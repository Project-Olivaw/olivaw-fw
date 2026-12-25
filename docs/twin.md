# Telemetry for the simulator and the viewer (feature `twin`)

The robot tells a computer what it feels and what it does, a hundred times a second. The computer
records it in the same kind of file the simulator writes, so a real walk can be laid over a simulated
one. The computer's side is [olivaw-twin](https://github.com/Project-Olivaw/olivaw-twin).

**Status: compiled and tested on the host, never flashed.** The frames of this firmware are read by
the real recorder in olivaw-twin's tests; no robot has sent one yet.

**It only reports.** No frame on this link can move a motor. Driving stays with the app, the
watchdog and the emergency stop.

```sh
./scripts/flash.sh potro,twin            # POTRO, over the USB cable
./scripts/flash.sh potro,twin,uplink     # and over Wi-Fi (WIFI_SSID, WIFI_PASS in secrets.toml)
./scripts/flash.sh twin,uplink           # the car
```

`potro` says which robot it is. It also gives both motors the same duty, the mean of the two sticks:
POTRO's motors are tied by chains, and two different duties would make them fight.

An empty `MQTT_HOST` now means "no broker": Wi-Fi comes up without MQTT.

## The IMU

A GY-6500 board (MPU-6500), four wires. Without it everything else still works.

| GY-6500 | ESP32 |
| --- | --- |
| VCC | 3V3 |
| GND | GND |
| SDA | GPIO 21 |
| SCL | GPIO 26 |

Screw or tape it flat and tight, chip up, its X arrow to the front of the robot. If it goes in
another way, say so in `IMU_AXES` in `olivaw-car/src/config.rs`; a mirrored mounting does not compile.

After power-up keep the robot still for two seconds: it is finding the gyro's offset, and sends no
IMU samples until it has.

**Check it once, by hand:** nose down must read as a positive pitch, right side down as a positive
roll, and turning left as a positive `imu.gz`.

## What is sent

| Group | Rate | What |
| --- | --- | --- |
| `imu` | 100 Hz | acceleration (4 g) and turn rate (1000 deg/s), 41 Hz low-pass, robot axes |
| `cmd` | 50 Hz | the duty the motors really get, after cap and ramp. POTRO: `duty`; car: `duty_left`, `duty_right` |
| `battery` | 2 Hz | pack voltage. Nothing at all when the divider is not wired |
| events | | app connected, emergency stop, commands stopped, battery low or empty, IMU lost |

Roll and pitch are worked out by the recorder, with the same filter the simulator uses.

## Record

Cable: never have the L298N's 5 V wire on VIN and the USB cable connected at the same time.

```sh
twin record --name first-walk --note "wood floor, full pack"        # cable
twin record --udp --name first-walk                                  # Wi-Fi
```

Over Wi-Fi there is no address to set. The robot says who it is once a second to the whole network,
and sends its samples only to the computer that answers, while it keeps answering. Anyone on that
network could listen: use your own.

## Cost

About 3.4 kB/s of the 11.5 kB/s the cable carries. The task never waits for the port: a sample that
finds no room is dropped, and the computer counts the gap. A sample every 10 ms on the first core
takes one 0.4 ms I2C transfer, during which the core does other work.
