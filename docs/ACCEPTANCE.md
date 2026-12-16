# Browser extension acceptance

This version targets browser calls; it does not claim FaceTime, native Teams or a system camera.

| Requirement                   | Evidence / status                                                                                                                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Extension-only repository     | Electron/Angular app, native integration, application packaging, obsolete scripts and dependencies removed                                                                                              |
| Install without Apple account | Unpacked Chrome Manifest V3 extension and ZIP build; no native component                                                                                                                                |
| Per-tab opt-in                | Engine starts only after Enable; early pre-join requests queue for a per-tab choice. Regular-camera choice passes through; switching back requires reload. Unrelated sites/screen sharing are untouched |
| Process outgoing camera/audio | Installed-extension fixture requests real MediaStreams from the intercepted API; video comes from the composited canvas and audio from the gated destination                                            |
| Local/offline models          | Strict-policy test takes the context offline before enabling; models/workers load from the extension                                                                                                    |
| Disappear / return            | State tests, real browser GPU pixel checks, and installed-extension transition/audio checks                                                                                                             |
| Preserve meeting mute         | The call’s audio clone remains disabled through disappearance and return; no meeting mute API is called                                                                                                 |
| Fail closed                   | Removing the vision frame stalls inference; outgoing tracks end and new requests reject without raw fallback                                                                                            |
| Strict site policy            | Fixture enforces script-src self, worker-src none, frame-src self and Trusted Types; extension-origin workers and DOM-built controls function                                                           |
| Audio fallback                | Forced AudioWorklet rejection exercises the shared ScriptProcessor gate on actual audio samples                                                                                                         |
| WebRTC / background           | Local two-peer transport test included; all 8 browser tests pass; exact results recorded in PROGRESS.md                                                                                                 |
| Real Teams / Google Meet      | Initial origin integration only; authenticated calls and a receiving participant remain to be tested                                                                                                    |
| Physical finger snaps         | Earlier desktop user retest succeeded; browser-extension hardware retest and quantified reliability remain separate acceptance                                                                          |
| Performance / soak            | No final-extension hour or memory/latency target pass claimed                                                                                                                                           |

Automated camera/audio are synthetic, including a generated continuous tone. They are not recorded human fixtures. The local demo never joins a meeting or sends media to another person. Real service testing must verify camera/audio selection, joining/rejoining, camera off/on, existing mute, meeting exit, tab switching, lighting/edges, ordinary movements/noise and crash/stop behavior.
