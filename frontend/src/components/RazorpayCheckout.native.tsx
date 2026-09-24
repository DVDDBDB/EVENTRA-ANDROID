import React from "react";
import { Modal, View, ActivityIndicator, StyleSheet, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { colors } from "@/src/theme";
import type { RazorpayCheckoutProps } from "./RazorpayCheckout.types";

function buildHtml(p: RazorpayCheckoutProps) {
  const order = p.order!;
  const opts = {
    key: order.key_id,
    amount: order.amount,
    currency: order.currency,
    name: "EventVexa",
    description: p.eventName,
    order_id: order.order_id,
    prefill: { name: p.name || "", contact: p.contact || "" },
    theme: { color: colors.brandPrimary },
  };
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0" />
<script src="https://checkout.razorpay.com/v1/checkout.js"></script></head>
<body style="background:#FFFFFF;margin:0">
<script>
  function post(msg){ window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(msg)); }
  var options = ${JSON.stringify(opts)};
  options.handler = function(r){ post({ type: 'success', payload: r }); };
  options.modal = { ondismiss: function(){ post({ type: 'dismiss' }); }, escape: true };
  try {
    var rzp = new Razorpay(options);
    rzp.on('payment.failed', function(resp){ post({ type: 'failed', payload: resp && resp.error }); });
    rzp.open();
  } catch(e){ post({ type: 'error', message: String(e) }); }
</script></body></html>`;
}

export default function RazorpayCheckout(props: RazorpayCheckoutProps) {
  const insets = useSafeAreaInsets();
  const { order, onSuccess, onClose } = props;
  const visible = !!order;

  const handleMessage = (event: { nativeEvent: { data: string } }) => {
    let msg: any;
    try {
      msg = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === "success") {
      onSuccess({
        razorpay_order_id: msg.payload.razorpay_order_id,
        razorpay_payment_id: msg.payload.razorpay_payment_id,
        razorpay_signature: msg.payload.razorpay_signature,
      });
    } else {
      // dismiss / failed / error
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent={false}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        {order ? (
          <WebView
            originWhitelist={["*"]}
            javaScriptEnabled
            domStorageEnabled
            source={{ html: buildHtml(props), baseUrl: "https://checkout.razorpay.com" }}
            onMessage={handleMessage}
            startInLoadingState
            renderLoading={() => (
              <View style={styles.loader}>
                <ActivityIndicator size="large" color={colors.brandPrimary} />
              </View>
            )}
            style={styles.web}
            {...(Platform.OS === "android" ? { mixedContentMode: "always" as const } : {})}
          />
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FFFFFF" },
  web: { flex: 1, backgroundColor: "#FFFFFF" },
  loader: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
});
