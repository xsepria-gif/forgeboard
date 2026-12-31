# Neon Drift - Game Design Document
**Version:** 0.3
**Engine:** Godot

## 1. Overview
Neon Drift is an arcade racing game where cars run on music and every drift charges a boost.

## 2. Core Loop
1. Pick a car
2. Race a track
3. Earn credits
4. Upgrade your car
5. Repeat on harder tracks

## 3. Cars
| Car | Speed | Grip | Price |
|---|---|---|---|
| Pulse | 60 | 80 | 0 |
| Viper | 85 | 50 | 1200 |
| Titan | 70 | 95 | TBD |

### 3.1 Drifting
Holding the drift button while turning fills the boost bar. A full bar gives 2 seconds of boost.

### 3.2 Garage
Players buy and upgrade cars here. Upgrades: engine, tires, nitro.

## 4. Tracks
**Sunset Mile**
- Length: 2.4 km
- Laps: 3
**Glass Harbor**
- Length: 3.1 km
- Laps: 2
**Skyline Zero**
- Length: 4 km
- Laps: 2

## 5. Beat Gates
Gates on the road light up on the beat. Driving through one exactly on the beat gives extra boost.
- Perfect hit gives 30 boost
- Early or late gives 10 boost
- Missing one breaks the combo

## 6. Audio
Each track has its own song. Music gets fuller as you gain places.

## 7. Not planned
No multiplayer in version 1. We will not include real-money purchases.

## 8. Open questions
- How many opponents per race?
- Do cars take damage?
