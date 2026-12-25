//! Telemetry for the computer (feature `twin`): the IMU, the duties, the battery and the events, in
//! the frames of `olivaw-wire`, over the USB cable next to the log and, with `uplink`, over Wi-Fi.
//!
//! It only reports. What arrives from the computer is a ping or a request to describe the numbers
//! again; nothing here can reach the motors. And it never waits: a sample that finds no room in the
//! serial port or in the Wi-Fi queue is dropped, and the computer sees the gap in the numbering.

use embassy_time::{Delay, Duration, Ticker};
use esp_hal::rng::Rng;
use esp_println::Printer;
use olivaw_board_esp32::imu::ImuBus;
use olivaw_board_esp32::serial_room;
use olivaw_imu::{Mpu6500, Zero};
use olivaw_report::{News, Reporter, groups};
use olivaw_wire::{Error, Framing, Level, MAX_ENCODED, Telemeter};

use crate::config;
use crate::shared::{now_us, with_state};

/// Who is talking, on one link. `boot` tells one power-up from the next.
pub fn telemeter(framing: Framing) -> Telemeter {
    // Truncation is the point: any 16 of the 32 random bits.
    #[allow(clippy::cast_possible_truncation)]
    let boot = Rng::new().random() as u16;
    let firmware = concat!("olivaw-fw ", env!("CARGO_PKG_VERSION"));
    Telemeter::new(
        config::ROBOT.name(),
        firmware,
        boot,
        groups(config::ROBOT),
        framing,
    )
}

/// One piece of news as a frame in `out`.
pub fn frame(tm: &mut Telemeter, news: &News, out: &mut [u8]) -> Result<usize, Error> {
    match *news {
        News::Sample {
            group,
            t_us,
            values,
            len,
        } => tm.data(group, t_us, &values[..len], out),
        News::Event { t_us, level, text } => tm.event(t_us, level, text, out),
    }
}

/// The USB cable.
struct Usb(Telemeter);

impl Usb {
    fn put(&mut self, make: impl FnOnce(&mut Telemeter, &mut [u8]) -> Result<usize, Error>) {
        let mut out = [0u8; MAX_ENCODED];
        if let Ok(n) = make(&mut self.0, &mut out)
            && serial_room::free() >= n
        {
            Printer::write_bytes(&out[..n]);
        }
    }
}

/// Every link gets every piece of news.
fn tell(usb: &mut Usb, news: News) {
    usb.put(|tm, out| frame(tm, &news, out));
    #[cfg(feature = "uplink")]
    super::twin_wifi::offer(news);
}

/// The IMU and what is known about it.
struct Imu {
    chip: Mpu6500<ImuBus>,
    zero: Zero,
    ready: bool,
    /// Ticks until the next try to set it up.
    wait: u32,
}

/// Owns the IMU. Looks at the car state at the IMU's rate, so nothing is older than one tick.
#[embassy_executor::task]
pub async fn run(bus: Option<ImuBus>) {
    let mut usb = Usb(telemeter(Framing::Stream));
    let mut reporter = Reporter::new(config::ROBOT);
    let mut imu = bus.map(|bus| Imu {
        chip: Mpu6500::new(bus, Mpu6500::<ImuBus>::ADDRESS),
        zero: Zero::new(),
        ready: false,
        wait: 0,
    });
    let mut ticker = Ticker::every(Duration::from_millis(config::TWIN_TICK_MS));
    let mut tick: u32 = 0;
    loop {
        ticker.next().await;
        if let Some(imu) = &mut imu {
            if imu.ready {
                sample(imu, &mut usb).await;
            } else if imu.wait > 0 {
                imu.wait -= 1;
            } else {
                match imu.chip.init(&mut Delay).await {
                    Ok(()) => {
                        log::info!("imu: ready; keep the robot still for two seconds");
                        imu.ready = true;
                    }
                    Err(e) => {
                        log::warn!("imu: {e:?} on GPIO21 (SDA) / GPIO26 (SCL), trying again");
                        imu.wait = config::TWIN_IMU_RETRY_TICKS;
                    }
                }
                ticker.reset(); // the set-up waits 120 ms: do not run the missed ticks in a burst
            }
        }
        let look = with_state(|s| s.look());
        reporter.look(&look, now_us(), |news| tell(&mut usb, news));

        // everything once at the start, then round and round for a computer that joins late
        if usize::try_from(tick).is_ok_and(|t| t < usb.0.description_len())
            || tick.is_multiple_of(config::TWIN_DESCRIBE_TICKS)
        {
            usb.put(Telemeter::describe);
        }
        tick = tick.wrapping_add(1);
    }
}

/// One IMU sample, in the robot's axes and without the gyro's offset.
async fn sample(imu: &mut Imu, usb: &mut Usb) {
    let t_us = now_us();
    match imu.chip.read().await {
        Ok(s) => {
            let mut values = config::IMU_AXES.apply(&s);
            if imu.zero.apply(&mut values) {
                tell(usb, event(t_us, Level::Info, "gyro offset found"));
            }
            if imu.zero.offset().is_some() {
                tell(usb, News::imu(t_us, values));
            }
        }
        Err(e) => {
            log::warn!("imu: {e:?}");
            tell(usb, event(t_us, Level::Warn, "the IMU stopped answering"));
            (imu.ready, imu.wait) = (false, config::TWIN_IMU_RETRY_TICKS);
        }
    }
}

const fn event(t_us: u32, level: Level, text: &'static str) -> News {
    News::Event { t_us, level, text }
}
