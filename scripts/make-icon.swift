import AppKit
import Foundation
let output = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "assets/icon.iconset"
try FileManager.default.createDirectory(atPath: output, withIntermediateDirectories: true)
for size in [16,32,64,128,256,512,1024] {
    let representation = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: size*4, bitsPerPixel: 32)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: representation)!
    let scale = CGFloat(size) / 1024
    NSGraphicsContext.current!.cgContext.scaleBy(x: scale, y: scale)
    let outer = NSBezierPath(roundedRect: NSRect(x: 48,y: 48,width: 928,height: 928), xRadius: 220,yRadius: 220)
    NSGradient(starting: NSColor(calibratedRed: 0.24,green: 0.19,blue: 0.32,alpha: 1), ending: NSColor(calibratedRed: 0.08,green: 0.07,blue: 0.11,alpha: 1))!.draw(in: outer, angle: -70)
    NSColor(calibratedRed: 0.45,green: 0.35,blue: 0.59,alpha: 0.5).setStroke();outer.lineWidth=3;outer.stroke()
    let star = NSBezierPath();star.move(to: NSPoint(x: 479,y: 788))
    star.curve(to: NSPoint(x: 725,y: 514),controlPoint1: NSPoint(x: 531,y: 614),controlPoint2: NSPoint(x: 564,y: 580))
    star.curve(to: NSPoint(x: 479,y: 244),controlPoint1: NSPoint(x: 554,y: 455),controlPoint2: NSPoint(x: 530,y: 414))
    star.curve(to: NSPoint(x: 226,y: 514),controlPoint1: NSPoint(x: 421,y: 414),controlPoint2: NSPoint(x: 398,y: 455))
    star.curve(to: NSPoint(x: 479,y: 788),controlPoint1: NSPoint(x: 397,y: 575),controlPoint2: NSPoint(x: 427,y: 610));star.close()
    NSGradient(starting:NSColor(calibratedRed:0.83,green:0.72,blue:1,alpha:1),ending:NSColor(calibratedRed:0.56,green:0.37,blue:0.89,alpha:1))!.draw(in:star,angle:-60)
    for (x,y,s,alpha) in [(760.0,680.0,19.0,0.9),(813,564,11,0.7),(757,389,15,0.8),(686,770,8,0.6),(846,704,8,0.5),(831,445,6,0.7)] {
        NSColor(calibratedRed:0.76,green:0.62,blue:0.96,alpha:alpha).setFill();NSBezierPath(roundedRect:NSRect(x:x,y:y,width:s,height:s),xRadius:3,yRadius:3).fill()
    }
    NSGraphicsContext.restoreGraphicsState()
    let png = representation.representation(using: .png, properties: [:])!
    let names: [Int:[String]] = [16:["icon_16x16.png"],32:["icon_16x16@2x.png","icon_32x32.png"],64:["icon_32x32@2x.png"],128:["icon_128x128.png"],256:["icon_128x128@2x.png","icon_256x256.png"],512:["icon_256x256@2x.png","icon_512x512.png"],1024:["icon_512x512@2x.png"]]
    for name in names[size]! { try png.write(to: URL(fileURLWithPath:output+"/"+name)) }
}
