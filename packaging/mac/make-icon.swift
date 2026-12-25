// Draws the DesignTrace app icon (a speech bubble with a three-line timeline)
// into an .iconset folder. Run on a Mac: swift make-icon.swift AppIcon.iconset
// build.sh turns the folder into AppIcon.icns with iconutil.

import AppKit

let folder = URL(fileURLWithPath: CommandLine.arguments[1])
let blue = NSColor(calibratedRed: 0.04, green: 0.34, blue: 0.82, alpha: 1)

func drawIcon(_ pixels: Int) -> Data? {
    guard let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels, bitsPerSample: 8,
                                     samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
                                     bytesPerRow: 0, bitsPerPixel: 0) else { return nil }
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let s = CGFloat(pixels)
    let inset = s * 0.09
    blue.setFill()
    NSBezierPath(roundedRect: NSRect(x: inset, y: inset, width: s - 2 * inset, height: s - 2 * inset), xRadius: s * 0.19, yRadius: s * 0.19).fill()
    NSColor.white.setFill()
    NSBezierPath(roundedRect: NSRect(x: s * 0.23, y: s * 0.38, width: s * 0.54, height: s * 0.37), xRadius: s * 0.08, yRadius: s * 0.08).fill()
    let tail = NSBezierPath()
    tail.move(to: NSPoint(x: s * 0.33, y: s * 0.40))
    tail.line(to: NSPoint(x: s * 0.33, y: s * 0.25))
    tail.line(to: NSPoint(x: s * 0.48, y: s * 0.40))
    tail.close()
    tail.fill()
    blue.setFill()
    let widths: [CGFloat] = [0.36, 0.26, 0.31]
    for (row, width) in widths.enumerated() {
        let y = s * (0.655 - 0.09 * CGFloat(row))
        NSBezierPath(roundedRect: NSRect(x: s * 0.31, y: y, width: s * width, height: s * 0.045), xRadius: s * 0.022, yRadius: s * 0.022).fill()
    }
    NSGraphicsContext.restoreGraphicsState()
    return rep.representation(using: .png, properties: [:])
}

try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
for size in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let name = scale == 1 ? "icon_\(size)x\(size).png" : "icon_\(size)x\(size)@2x.png"
        guard let png = drawIcon(size * scale) else { fatalError("could not draw " + name) }
        try png.write(to: folder.appendingPathComponent(name))
    }
}
