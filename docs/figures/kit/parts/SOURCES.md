# Where the part dimensions come from

Every size in `parts/` is in millimetres. A number comes from a datasheet, a maker's drawing or a
shop listing named here. A number marked **[measure]** is our best reading of photos and drawings,
not a published figure: measure the real part with calipers and correct it here and in the code
(the same tag marks it there). Never invent a source.

Small detail on a part (chip markings, screw recesses, vent scores, silkscreen) is drawn to look
right, not to a drawing, and is not listed.

## Boards (`esp32.mjs`, `power.mjs`)

| Part | Size | Source |
|---|---|---|
| ESP32 DevKit V1, 30 pin | board 51.8 x 28.2, mounting holes 2.8 | Fritzing forum, "DOIT ESP32 DevKit V1" (forum.fritzing.org/t/doit-esp32-devkit-v1/6158/9) |
| ESP32 DevKit V1 header rows | 22.86 apart (9 x 2.54) | **[measure]** |
| ESP32-WROOM-32 module | 18 x 25.5 x 3.1 | Espressif, ESP32-WROOM-32 datasheet, physical dimensions |
| ESP32-S2 Mini | 34.3 x 25.4 | WEMOS docs, S2 mini (wemos.cc/en/latest/s2/s2_mini.html) |
| GY-6500 breakout | about 15 x 25 | **[measure]** |
| MPU-6500 chip | QFN 3 x 3 x 0.9 | TDK InvenSense, MPU-6500 product page |
| MP1584EN buck module | 22 x 17 x 4 | 45-in-1 sensor kit docs, MP1584EN module |
| L298N module | 43 x 43 x 27 | retailer listing of the red L298N board |
| L298N chip (Multiwatt15) | 19.6 x 5 x 10.7 | RS Components, L298N package drawing |
| Trim pot, small terminals | | **[measure]** |

## Batteries (`power.mjs`)

| Part | Size | Source |
|---|---|---|
| 3S 2200 mAh LiPo | 105 x 35 x 24 | HobbyKing, Turnigy 2200 mAh 3S 25C listing |
| 1S LiPo (default) | 50 x 30 x 8 | **[measure]**: pass the real pack's size as `l`, `w`, `t` |

## Connectors (`connectors.mjs`)

| Part | Size | Source |
|---|---|---|
| XT60 | 15.5 x 8.1 face | Amass XT60W-F drawing, 20.2 x 15.5 x 8.1 |
| XT60 body length, pin spacing | 16, 7.2 | **[measure]** |
| JST PH | 2.0 pitch; PHR-2 housing 5.8 wide | JST, PH connector datasheet (ePH) |
| JST PH housing depth and height | 4.5, 6.0 | **[measure]** |
| JST XH | 2.5 pitch; XHP-2 7.3 x 5.7 | RS Components, XHP-2 listing |
| JST XH header height | 9.8 mounted | JST, XH connector datasheet |

## Servos (`servos.mjs`)

| Part | Size | Source |
|---|---|---|
| MG90S | 22.8 x 12.2 x 28.5 | TowerPro MG90S product page; servodatabase.com |
| MG90S speed | 0.10 s per 60 degrees at 4.8 V (0.08 at 6 V) | TowerPro MG90S product page (towerpro.com.tw/product/mg90s-3); used by the slew demo |
| MG90S ears and holes | ears to +-16, holes at +-13.9, shaft 6.1 from the end | **[measure]** |
| Feetech STS3215 | 45.2 x 24.7 x 35 | Feetech and Waveshare STS3215 product pages |
| STS3215 horn | 20 OD, 25 T | DFRobot 25T aluminium horn listing |

## Motors (`motors.mjs`)

| Part | Size | Source |
|---|---|---|
| NEMA 17 | 42.3 square (42 nominal), holes 31 apart, shaft 5 | RepRap wiki "NEMA 17 stepper motor"; JLCMC NEMA 17 drawing |
| NEMA 17 pilot | 22 | **[measure]** |
| TT gear motor | 70 x 22 x 22 | Adafruit product 3801 |
| TT shafts (5.4 and 3.7 across the flats), boss sizes 22.5 / 18.8 | | **[measure]** |
| JGA25-370 | 25 diameter, 4 mm D shaft, about 54 long | rcdrone and RobotShop JGA25-370 listings |
| JGA25-370 gearbox and can lengths | | **[measure]** |
| 8520 coreless motor | 8.5 x 20, 1.0 shaft, 46000 rpm no load | DFRobot FIT0796 |
| Props for 8520 | 55, 65, 75 | shop listings of 8520 propellers |
| Motor time constant in the PWM demo | 0.12 s | **[measure]** |

## Small components (`smd.mjs`)

| Part | Size | Source |
|---|---|---|
| SOT-23 | 2.9 x 1.3 x 1.0, 0.95 pitch | NXP SOT23 package outline; JEDEC TO-236 |
| 0603 resistor | 1.6 x 0.8 x 0.45 | Yageo RC series datasheet |
| SOD-123 | 2.675 x 1.6 x 1.15; 3.7 over the leads | NXP SOD123 outline; onsemi SOD-123 drawing |
| Electrolytic capacitor | 6.3 x 11.2, 2.5 lead pitch, 0.5 leads | Panasonic EEU-FR, Mouser catalog |
| Perfboard | 2.54 pitch | standard 0.1 inch grid |
| RK09 potentiometer | body and shaft | **[measure]** |

## Fasteners and bearings (`hardware.mjs`)

| Part | Size | Source |
|---|---|---|
| M3 socket head | head 5.5, hex key 2.5 | ISO 4762; hex size from accu.co.uk |
| M3 socket head height | 3 | **[measure]** (ISO 4762 gives 3 max) |
| M3 button head | head 5.7 | ISO 7380, as in `kit/cad` kit_hardware.py |
| M3 heat-set insert | 4.6 x 5.7 | ruthex M3 insert, 3DJake listing |
| M3 nut | 5.5 across flats, 2.4 high | **[measure]** |
| 608 bearing | 8 x 22 x 7 | SKF 608 via RS Components |
| 623 bearing | 3 x 10 x 4 | **[measure]** |

## Step-stick (`stepstick.mjs`)

- TMC2209 module 15.24 x 20.32 mm, header rows 12.7 mm apart: `kit/cad/SOURCES.md` (TMC2209 entry).
- Heat sink size: `[measure]`.
