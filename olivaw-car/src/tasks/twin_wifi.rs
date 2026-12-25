//! The same telemetry over Wi-Fi (features `twin` and `uplink`): one frame per datagram, port 47800.
//!
//! No address to configure. The robot says who it is to the whole network once a second; `twin record
//! --udp` hears it and pings; the robot then sends its samples to that computer, for as long as the
//! pings keep coming. Nobody listening: nothing sent.

use core::sync::atomic::{AtomicBool, Ordering};

use embassy_futures::select::{Either3, select3};
use embassy_net::udp::{PacketMetadata, UdpSocket};
use embassy_net::{IpEndpoint, Ipv4Address, Stack};
use embassy_sync::channel::Channel;
use embassy_time::{Duration, Instant, Ticker};
use olivaw_report::News;
use olivaw_wire::{Framing, MAX_ENCODED, StreamDecoder, Telemeter, kind};
use static_cell::StaticCell;

use super::twin::{frame, telemeter};
use crate::config;
use crate::shared::{Raw, now_us};

static NEWS: Channel<Raw, News, 32> = Channel::new();
static LISTENED: AtomicBool = AtomicBool::new(false);

struct Buffers {
    rx_meta: [PacketMetadata; 4],
    rx: [u8; 512],
    tx_meta: [PacketMetadata; 16],
    tx: [u8; 1024],
}
static BUFFERS: StaticCell<Buffers> = StaticCell::new();

/// Hand over one piece of news. Dropped when nobody listens or the queue is full.
pub fn offer(news: News) {
    if LISTENED.load(Ordering::Relaxed) {
        let _ = NEWS.try_send(news);
    }
}

/// Owns the socket.
#[embassy_executor::task]
pub async fn run(stack: Stack<'static>) {
    let b = BUFFERS.init(Buffers {
        rx_meta: [PacketMetadata::EMPTY; 4],
        rx: [0; 512],
        tx_meta: [PacketMetadata::EMPTY; 16],
        tx: [0; 1024],
    });
    stack.wait_config_up().await;
    let mut socket = UdpSocket::new(stack, &mut b.rx_meta, &mut b.rx, &mut b.tx_meta, &mut b.tx);
    if let Err(e) = socket.bind(config::TWIN_UDP_PORT) {
        log::error!("twin: port {} refused ({e:?})", config::TWIN_UDP_PORT);
        return;
    }
    let everyone = IpEndpoint::new(Ipv4Address::BROADCAST.into(), config::TWIN_UDP_PORT);
    let mut tm = telemeter(Framing::Packet);
    let mut computer: Option<(IpEndpoint, Instant)> = None;
    let mut second = Ticker::every(Duration::from_secs(1));
    let (mut heard, mut out) = ([0u8; MAX_ENCODED], [0u8; MAX_ENCODED]);
    log::info!("twin: `twin record --udp` on a computer of this network will find the robot");
    loop {
        match select3(socket.recv_from(&mut heard), NEWS.receive(), second.next()).await {
            Either3::First(got) => {
                let Ok((n, from)) = got else { continue };
                let Some(ask) = StreamDecoder::check(&heard[..n]) else {
                    continue;
                };
                if computer.is_none_or(|(c, _)| c != from.endpoint) {
                    log::info!("twin: {} is listening", from.endpoint);
                }
                computer = Some((from.endpoint, Instant::now()));
                LISTENED.store(true, Ordering::Relaxed);
                if let Some(n) = tm.answer(ask, now_us(), &mut out) {
                    send(&socket, &out[..n], from.endpoint).await;
                }
                if ask[1] == kind::DESCRIBE {
                    for _ in 0..tm.description_len() {
                        describe(&socket, &mut tm, &mut out, from.endpoint).await;
                    }
                }
            }
            Either3::Second(news) => {
                if let Some((to, _)) = computer
                    && let Ok(n) = frame(&mut tm, &news, &mut out)
                {
                    send(&socket, &out[..n], to).await;
                }
            }
            Either3::Third(()) => {
                if computer.is_some_and(|(_, at)| at.elapsed().as_millis() > config::TWIN_QUIET_MS)
                {
                    log::info!("twin: nobody is listening any more");
                    computer = None;
                    LISTENED.store(false, Ordering::Relaxed);
                    NEWS.clear();
                }
                let to = computer.map_or(everyone, |(c, _)| c);
                describe(&socket, &mut tm, &mut out, to).await;
            }
        }
    }
}

async fn describe(socket: &UdpSocket<'_>, tm: &mut Telemeter, out: &mut [u8], to: IpEndpoint) {
    if let Ok(n) = tm.describe(out) {
        send(socket, &out[..n], to).await;
    }
}

/// A lost datagram is a gap in the numbering, not an error to handle here.
async fn send(socket: &UdpSocket<'_>, bytes: &[u8], to: IpEndpoint) {
    if let Err(e) = socket.send_to(bytes, to).await {
        log::debug!("twin: {e:?}");
    }
}
