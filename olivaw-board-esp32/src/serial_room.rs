//! How much the log's serial port can take right now without making the caller wait.
//!
//! `esp-println` waits, with interrupts off, while the port's buffer is full. A log line may do that
//! once in a while; a hundred samples a second may not. Ask first and drop the sample.

use esp_hal::peripherals::UART0;

/// Bytes the port's transmit buffer holds.
const FIFO: usize = 128;

/// Free bytes in the transmit buffer of UART0.
#[must_use]
pub fn free() -> usize {
    FIFO.saturating_sub(usize::from(
        UART0::regs().status().read().txfifo_cnt().bits(),
    ))
}
