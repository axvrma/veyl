# Acceptance evidence

Status describes this computer's actual evidence, not planned capability.

| Requirement                                            | Evidence / status                                                                                                                                                                                                    |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reliable desktop launch and premium UI                 | Built and opened as Electron and a packaged Apple Silicon .app; UI inspected using computer controls                                                                                                                 |
| Camera / microphone selection                          | Implemented; synthetic-media device selectors tested. FaceTime and built-in microphone opened live in development and packaged probes; Brio opened with a dark image; selector persistence regression test passes    |
| Believable empty-room calibration                      | GPU temporal averaging and person-presence guard implemented; synthetic flow passes. Actual empty-room capture and stable room output inspected with a human disappearance; detailed edge quality remains unmeasured |
| Cinematic disappearance and reconstruction             | Instanced foreground-colored GPU dust implemented; actual WebGL compile/draw/pixel privacy test passes. Human disappearance and return observed; detailed edge/cinematic quality needs further review                |
| Real finger snap and second snap                       | Initial physical return failed; timing/scheduling fixes applied and user confirmed both snaps worked on retest. Rates/latency unmeasured                                                                             |
| Reject ordinary movements, typing, claps, mouse clicks | Unit negatives cover acoustic-only events, static compression, slow release, missing/low-confidence hands. Recorded human/real-world negatives not tested                                                            |
| Virtual camera discoverable / meeting video            | Swift CMIO source, native transport, and activation helper compile. Signing/provisioning/activation and meeting delivery blocked                                                                                     |
| Virtual microphone silence                             | AudioWorklet output sample tests pass. Third-party virtual-output routing implemented. No virtual audio device installed; receiving-app silence not yet verified                                                     |
| Restore audio without overriding meeting mute          | State tests cover previous local mute. No meeting application mute API exists in the code. Meeting verification pending                                                                                              |
| Global shortcuts                                       | Registered with Electron, tray/menu actions implemented. Actual OS shortcut gesture testing pending                                                                                                                  |
| Offline operation                                      | Playwright sets the app context offline before starting capture; bundled models/workers and full effect flow pass                                                                                                    |
| One continuous hour                                    | Not passed: physical session lasted 3,600 s but 37/120 status samples were stopped; historical completion flag was insufficient. Synthetic transition run incomplete at ~1,714 s                                     |
| Performance measurements                               | Native shared-memory conversion+copy measured; renderer/process measurements captured in JSON. End-to-end meeting and audio latency unmeasured                                                                       |
| macOS .app and DMG                                     | Unsigned development artifacts under release; DMG checksum verified. No Developer ID or notarization                                                                                                                 |
| Windows / Linux                                        | Roadmaps only; no support claim                                                                                                                                                                                      |

## Further physical test protocol

1. Grant Snap Vanish camera/microphone access through normal macOS prompts. Confirm both FaceTime HD Camera and Brio 100, and two physical microphones, independently; disconnect each during use and confirm safe stop.
2. Record numeric results, not camera/audio recordings by default. Capture a genuinely empty room. Check hair/shoulder edges, lighting shifts, camera movement, moving background objects, and stepping outside the old mask while invisible.
3. Test at least 30 snaps for disappearance and 30 for return at multiple camera distances. Measure trigger success and latency from visual/acoustic release. Run at least 5 minutes each of typing, clapping, clicking, tapping, ordinary gestures, speech, and background noise. Do not tune only to one successful snap.
4. After signed camera activation and authorized loopback installation, select the virtual devices in actual Meet, Zoom, Teams, Discord and OBS versions available locally. Use a receiving participant to verify processed frames and silent audio during invisibility. Test pre-existing meeting mute, multiple consumers, app crashes, emergency stop, sleep/wake, and one hour on the final binary.
5. Repeat with internet unavailable. Do not disconnect the user's computer networking during unrelated work; use an agreed offline test environment.

Recorded human fixtures have not been created or supplied. The current automated fixtures are synthetic and are explicitly labeled in tests. No real-world accuracy or app compatibility claim should be made until these steps are completed.

## Automated result

Latest source: 16 unit tests and 4 Electron tests pass. The fourth Electron test delays first hand inference beyond three seconds, verifies successful warm-up, then blocks subsequent results and verifies the three-second steady-state watchdog stops capture. These are synthetic fixtures, not recorded human examples. Native compile/transport tests delivered 90/90 concurrent frames.
