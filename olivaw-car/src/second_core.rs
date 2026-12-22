//! The second core (features `voice` or `eyes`): its own executor for the expression task, the eye
//! task and the serial console.
//!
//! The first core keeps exactly the tasks it runs without the features (drive, BLE, battery,
//! telemetry, LED, lidar, uplink) plus the buzzer task, whose every wake-up is a few register
//! writes. The eye's page rendering, the phrase generation and the console parsing never run
//! between two `.await`s of the drive or BLE tasks, and the I2C and console UART interrupts are
//! bound here, not on the first core. The two cores share only short critical sections: the car
//! state lock, the links' signals and atomics.

use esp_hal::interrupt::software::SoftwareInterrupt;
use esp_hal::system::Stack;
use esp_rtos::embassy::Executor;
use olivaw_board_esp32::second_core::SecondCore;
use static_cell::{ConstStaticCell, StaticCell};

use crate::{config, spawn, tasks};

static STACK: ConstStaticCell<Stack<{ config::SECOND_CORE_STACK }>> =
    ConstStaticCell::new(Stack::new());
static EXECUTOR: StaticCell<Executor> = StaticCell::new();

/// Start the second core and its tasks. Returns at once; the first core carries on.
pub fn start(parts: SecondCore, int1: SoftwareInterrupt<'static, 1>) {
    let SecondCore {
        cpu_ctrl,
        console,
        #[cfg(feature = "eyes")]
        eyes,
    } = parts;
    esp_rtos::start_second_core(cpu_ctrl, int1, STACK.take(), move || {
        let executor = EXECUTOR.init(Executor::new());
        executor.run(move |spawner| {
            log::info!(
                "second core: expression, console{}",
                if cfg!(feature = "eyes") { ", eye" } else { "" }
            );
            spawn(spawner, "expression", tasks::expression::run());
            match console.into_async() {
                Ok(rx) => spawn(spawner, "console", tasks::console::run(rx)),
                Err(e) => log::error!("console: UART0 RX rejected ({e:?}); mutes unavailable"),
            }
            #[cfg(feature = "eyes")]
            match eyes.into_async() {
                Ok(i2c) => spawn(spawner, "eyes", tasks::eyes::run(i2c)),
                Err(e) => log::error!("eyes: I2C0 rejected ({e:?}); running without the eye"),
            }
        })
    });
}
