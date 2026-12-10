# Related papers and projects

A reading list for taking this firmware further. Every link was opened when the entry was added.
**Read first** marks the four to start with.

## How late can a drive command arrive before the driver notices?

| | Paper | What to take from it for this repo |
| --- | --- | --- |
| **Read first** | Thomas B. Sheridan. *Space Teleoperation Through Time Delay: Review and Prognosis.* IEEE Transactions on Robotics and Automation, 1993. [link](https://doi.org/10.1109/70.258052) | The classic account of what delay does to a person steering a machine, and why the firmware should hold safety locally (watchdog, slew, E-stop) instead of trusting the link. |
| | I. Scott MacKenzie, Colin Ware. *Lag as a Determinant of Human Performance in Interactive Systems.* CHI, 1993. [link](https://doi.org/10.1145/169059.169431) | Measured cost of lag on a pointing task; use it to set a budget for the path from stick to motor and to judge the 20 Hz frame rate and the 500 ms watchdog. |
| | Jessie Y. C. Chen, Ellen C. Haas, Michael J. Barnes. *Human Performance Issues and User Interface Design for Teleoperated Robots.* IEEE Transactions on Systems, Man, and Cybernetics, Part C, 2007. [link](https://doi.org/10.1109/TSMCC.2007.905819) | A review of how latency and update rate degrade remote driving, with thresholds worth comparing against measured BLE numbers. |

## What can Bluetooth LE actually deliver?

| | Paper | What to take from it for this repo |
| --- | --- | --- |
| **Read first** | Carles Gomez, Joaquim Oller, Josep Paradells. *Overview and Evaluation of Bluetooth Low Energy: An Emerging Low-Power Wireless Technology.* Sensors, 2012. [link](https://www.mdpi.com/1424-8220/12/9/11734) | How connection interval, peripheral latency and supervision timeout set the delay and the loss behaviour of the drive characteristic. |
| | Jacopo Tosi, Fabrizio Taffoni, Marco Santacatterina, Roberto Sannino, Domenico Formica. *Performance Evaluation of Bluetooth Low Energy: A Systematic Review.* Sensors, 2017. [link](https://www.mdpi.com/1424-8220/17/12/2898) | Collected measurements of throughput, latency and range across many studies, to sanity-check the car's own link numbers. |
| | Raúl Rondón, Mikael Gidlund, Krister Landernäs. *Evaluating Bluetooth Low Energy Suitability for Time-Critical Industrial IoT Applications.* International Journal of Wireless Information Networks, 2017. [link](https://doi.org/10.1007/s10776-017-0357-0) | A model of worst-case delay under retransmissions, which is the case the watchdog has to cover. |

## How should async firmware on a small microcontroller be structured?

| | Paper | What to take from it for this repo |
| --- | --- | --- |
| **Read first** | Amit Levy, Bradford Campbell, Branden Ghena, Daniel B. Giffin, Pat Pannuto, Prabal Dutta, Philip Levis. *Multiprogramming a 64kB Computer Safely and Efficiently.* SOSP, 2017. [link](https://doi.org/10.1145/3132747.3132786) | Tock, an embedded operating system in Rust: how to isolate concerns and share buffers on a memory-starved chip, a useful contrast to one Embassy task per concern talking through `shared.rs`. |

## How should the lidar stream leave the car?

| | Paper | What to take from it for this repo |
| --- | --- | --- |
| **Read first** | Edwin Olson. *A Passive Solution to the Sensor Synchronization Problem.* IROS, 2010. [link](https://april.eecs.umich.edu/papers/details.php?name=olson2010) | Scan frames cross Wi-Fi with variable delay; stamp them with the car's clock and let the hub recover the offset this way. |
| | Wen-Yew Liang, Yuyuan Yuan, Hsiang-Jui Lin. *A Performance Study on the Throughput and Latency of Zenoh, MQTT, Kafka, and DDS.* arXiv, 2023. [link](https://arxiv.org/abs/2303.09419) | Measured throughput and latency of MQTT against the alternatives, to decide whether the uplink should stay on MQTT as scan rates grow. |
| | Johann Borenstein, Liqiang Feng. *Measurement and Correction of Systematic Odometry Errors in Mobile Robots.* IEEE Transactions on Robotics and Automation, 1996. [link](https://doi.org/10.1109/70.544770) | The calibration test to run when encoders are added to `olivaw-drive`, before odometry is put on the wire. |

## Open-source projects and datasets

| Project | What to read in it |
| --- | --- |
| [Embassy](https://github.com/embassy-rs/embassy) | The executor, timers and channels every task here is built on. |
| [esp-hal](https://github.com/esp-rs/esp-hal) and [The Rust on ESP Book](https://docs.espressif.com/projects/rust/book/) | The HAL and its official guide; read the release notes before bumping the pinned version line. |
| [TrouBLE](https://github.com/embassy-rs/trouble) | The BLE host stack; its examples show connection-parameter requests and notification back-pressure. |
| [rust-mqtt](https://github.com/obabec/rust-mqtt) | The `no_std` MQTT client behind the `uplink` feature. |
| [MQTT Version 5.0, OASIS Standard](https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html) | Quality-of-service levels, retained messages and last-will, which define what the hub sees when the car drops off. |
| [Bluetooth Core Specification](https://www.bluetooth.com/specifications/specs/core-specification-6-0/) | The source for connection parameters, MTU exchange and write-without-response semantics. |
| [RTIC](https://github.com/rtic-rs/rtic) | The interrupt-priority alternative to an async executor, for comparison if the drive loop ever needs hard timing. |
| [zenoh-pico](https://github.com/eclipse-zenoh/zenoh-pico) | A microcontroller client for Zenoh, the candidate replacement for the MQTT uplink. |

## Where this could go next

- **Measure the control path.** Log the time from BLE write to duty change and compare with the budgets in MacKenzie and Ware, and Chen et al.; tune the connection interval using Gomez et al.
- **Timestamp at the source.** Add a car-clock stamp to scan and telemetry frames so the hub can apply Olson's passive synchronisation.
- **Encoders and odometry.** Add wheel encoders to `olivaw-drive` and calibrate with the Borenstein and Feng test before publishing odometry.
- **Revisit the uplink transport.** Compare MQTT with zenoh-pico on the real network using the method of Liang et al.
