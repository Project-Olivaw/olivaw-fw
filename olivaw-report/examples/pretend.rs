//! Ten seconds of what a robot would send over its cable, on stdout: log lines and frames together.
//! olivaw-twin's tests read it with the real recorder, so the two repos cannot drift apart.
//!
//!     cargo run -p olivaw-report --example pretend -- potro > raw.bin

use std::io::Write as _;

use olivaw_proto::Flags;
use olivaw_report::{Look, News, Reporter, Robot, groups};
use olivaw_wire::{Framing, MAX_ENCODED, Telemeter};

fn main() -> std::io::Result<()> {
    let robot = match std::env::args().nth(1).as_deref() {
        Some("car") => Robot::Car,
        _ => Robot::Potro,
    };
    let mut tm = Telemeter::new(
        robot.name(),
        "olivaw-fw pretend",
        7,
        groups(robot),
        Framing::Stream,
    );
    let mut reporter = Reporter::new(robot);
    let mut out = [0u8; MAX_ENCODED];
    let mut io = std::io::stdout().lock();
    let mut look = Look {
        battery_mv: 11_730,
        flags: Flags::WATCHDOG_STALE,
        ..Look::default()
    };
    for tick in 0..1000u32 {
        let now = 3_000_000 + tick * 10_000;
        if tick < 10 || tick % 25 == 0 {
            let n = tm.describe(&mut out).unwrap_or(0);
            io.write_all(&out[..n])?;
        }
        if tick % 100 == 0 {
            io.write_all(b"INFO - t=3s batt 11730 mV\r\n")?;
        }
        if tick % 2 == 0 {
            // from second 2 to second 8 it walks at half duty; the app goes silent at the end
            let duty = if (200..800).contains(&tick) { 500 } else { 0 };
            (look.left, look.right, look.drive_us) = (duty, duty, now - 1_000);
            look.flags = Flags(if (200..800).contains(&tick) {
                Flags::BLE_CONNECTED.0
            } else {
                Flags::WATCHDOG_STALE.0
            });
        }
        if tick % 50 == 0 {
            look.battery_us = now - 2_000;
        }
        let mut news = vec![News::imu(now, [-1422, 0, 8068, 0, 0, 0])]; // still, nose down by 10 degrees
        reporter.look(&look, now, |n| news.push(n));
        for n in news {
            let n = match n {
                News::Sample {
                    group,
                    t_us,
                    values,
                    len,
                } => tm.data(group, t_us, &values[..len], &mut out),
                News::Event { t_us, level, text } => tm.event(t_us, level, text, &mut out),
            };
            io.write_all(&out[..n.unwrap_or(0)])?;
        }
    }
    Ok(())
}
