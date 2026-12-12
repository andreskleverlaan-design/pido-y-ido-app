import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        PidoViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

// La app se queda quieta: sin rebote ni movimiento de lado a lado.
class PidoViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        guard let sv = webView?.scrollView else { return }
        sv.bounces = false
        sv.alwaysBounceHorizontal = false
        sv.alwaysBounceVertical = false
        sv.showsHorizontalScrollIndicator = false
        sv.bouncesZoom = false
        sv.minimumZoomScale = 1
        sv.maximumZoomScale = 1
    }
}
