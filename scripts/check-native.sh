#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p native/macos/build
clang -O2 -c native/macos/AtomicFrames.c -o native/macos/build/AtomicFrames.o
swiftc -O -import-objc-header native/macos/AtomicFrames.h native/macos/SharedFrames.swift native/macos/FrameWriter.swift native/macos/build/AtomicFrames.o -o native/macos/build/frame-writer
swiftc -O -import-objc-header native/macos/AtomicFrames.h native/macos/SharedFrames.swift native/macos/CameraExtension.swift native/macos/build/AtomicFrames.o -o native/macos/build/camera-extension
swiftc -parse-as-library native/macos/ActivateCamera.swift -o native/macos/build/activate-camera
printf 'Compiled frame writer, CMIO extension, and activation helper. No extension installed.\n'
swiftc -O -import-objc-header native/macos/AtomicFrames.h native/macos/SharedFrames.swift native/macos/FrameTransportTest.swift native/macos/build/AtomicFrames.o -o native/macos/build/frame-transport-test
native/macos/build/frame-transport-test
