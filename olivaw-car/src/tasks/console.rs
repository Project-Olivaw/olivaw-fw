//! The serial console (features `voice` / `eyes`), on the second core: one command per line on
//! UART0 at 115200 baud, the same port the log goes out on. `help` lists the commands.
//!
//! The voice and eye mutes live here because the pilot app's BLE control characteristic has no
//! opcode for them and adding one would change its wire format.

use esp_hal::Async;
use esp_hal::uart::UartRx;
use olivaw_expression::cli::{self, Command};

use crate::shared::EXPRESSION_CMDS;

/// Longest command line, bytes.
const LINE_MAX: usize = 32;
/// Longest frame a computer sends here (a ping), with room to spare.
const FRAME_MAX: usize = 16;

/// Owns UART0 RX (GPIO3).
#[embassy_executor::task]
pub async fn run(mut rx: UartRx<'static, Async>) {
    let (mut line, mut len) = ([0u8; LINE_MAX], 0usize);
    let mut buf = [0u8; 16];
    // `twin record` pings over the same cable: skip what stands between two zero bytes
    let mut skip = 0usize;
    log::info!("console: {}", cli::HELP);
    loop {
        let Ok(n) = rx.read_async(&mut buf).await else {
            continue;
        };
        for &byte in &buf[..n] {
            if byte == 0 {
                (skip, len) = (if skip > 0 { 0 } else { FRAME_MAX }, 0);
            } else if skip > 0 {
                skip -= 1;
            } else if byte == b'\n' || byte == b'\r' {
                if let Ok(text) = core::str::from_utf8(&line[..len]) {
                    execute(text);
                }
                len = 0;
            } else if len < line.len() {
                line[len] = byte;
                len += 1;
            }
        }
    }
}

fn execute(text: &str) {
    match cli::parse(text) {
        Some(Command::Help) => esp_println::println!("{}", cli::HELP),
        Some(Command::Stats) => stats(),
        Some(cmd) => {
            if EXPRESSION_CMDS.try_send(cmd).is_ok() {
                esp_println::println!("ok: {cmd:?}");
            } else {
                esp_println::println!("busy, try again");
            }
        }
        None if text.trim().is_empty() => {}
        None => esp_println::println!("unknown command. {}", cli::HELP),
    }
}

/// The back ends' numbers, for the first bench session.
fn stats() {
    #[cfg(feature = "voice")]
    {
        let v = &crate::shared::VOICE;
        esp_println::println!(
            "voice: {}, sounding {}, longest wake-up {} us",
            if v.enabled() { "on" } else { "off" },
            v.busy(),
            v.worst_us()
        );
    }
    #[cfg(feature = "eyes")]
    {
        let e = &crate::shared::EYES;
        esp_println::println!(
            "eyes: {}, display answering {}, frames {}, bus {} us last frame, longest wake-up {} us",
            if e.enabled() { "on" } else { "off" },
            e.present() & 1 == 1,
            e.frames(),
            e.bus_us(),
            e.worst_us()
        );
    }
}
