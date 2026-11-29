package in.gochar.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.content.pm.PackageManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

public final class MainActivity extends Activity {
    // Use the stable production alias. Keep both official aliases internal because
    // Vercel may redirect between them during canonical-domain routing.
    private static final String APP_URL = "https://gochar-new.vercel.app/";

    private static boolean isGocharHost(String host) {
        if (host == null) return false;
        return "gochar-new.vercel.app".equalsIgnoreCase(host)
                || "gochar-three.vercel.app".equalsIgnoreCase(host)
                || "gochar-68guwwoi6-circle-team-13a32529.vercel.app".equalsIgnoreCase(host);
    }

    private WebView webView;
    private ProgressBar progress;
    private View offlinePanel;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(25, 0, 68));
        getWindow().setNavigationBarColor(Color.rgb(9, 0, 31));
        AlertScheduler.ensureNotificationChannel(this);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(9, 0, 31));

        // Android 15 enforces edge-to-edge for apps targeting SDK 35.
        // Keep the web content and loading/error overlays below system bars
        // and clear of display cutouts while preserving the purple status area.
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets safeInsets = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                );
                view.setPadding(
                        safeInsets.left,
                        safeInsets.top,
                        safeInsets.right,
                        safeInsets.bottom
                );
                return insets;
            });
        }

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(9, 0, 31));
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setUserAgentString(settings.getUserAgentString() + " GocharAndroid/1.0.3");

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(webView, true);

        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        progress.setProgressTintList(android.content.res.ColorStateList.valueOf(Color.rgb(240, 193, 78)));
        progress.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(48, 28, 87)));

        offlinePanel = createOfflinePanel();

        webView.setWebViewClient(new WebViewClient() {
            private boolean routeUrl(Uri uri) {
                if (uri == null) return true;
                String scheme = uri.getScheme() == null ? "" : uri.getScheme();

                // Keep the official Gochar production aliases in this native
                // Activity, including canonical redirects between the aliases.
                if ("https".equalsIgnoreCase(scheme) && isGocharHost(uri.getHost())) {
                    return false;
                }

                // Only URLs outside Gochar are handed to Android's browser or
                // the appropriate phone/email application.
                if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)
                        || "tel".equalsIgnoreCase(scheme) || "mailto".equalsIgnoreCase(scheme)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                        // Keep the app usable when no external handler is installed.
                    }
                    return true;
                }
                return true;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return routeUrl(request.getUrl());
            }

            // Keep the legacy callback covered on older Android WebView versions.
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                try {
                    return routeUrl(Uri.parse(url));
                } catch (Exception ignored) {
                    return true;
                }
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                progress.setVisibility(View.VISIBLE);
                offlinePanel.setVisibility(View.GONE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progress.setVisibility(View.GONE);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request,
                                        android.webkit.WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame()) {
                    progress.setVisibility(View.GONE);
                    offlinePanel.setVisibility(View.VISIBLE);
                }
            }
        });

        webView.addJavascriptInterface(new GocharNativeBridge(), "GocharNative");

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progress.setProgress(newProgress);
                if (newProgress >= 100) progress.setVisibility(View.GONE);
                else progress.setVisibility(View.VISIBLE);
            }
        });

        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        FrameLayout.LayoutParams progressParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(3), Gravity.TOP
        );
        root.addView(progress, progressParams);
        root.addView(offlinePanel, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        offlinePanel.setVisibility(View.GONE);
        setContentView(root);

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            Uri launchData = getIntent() == null ? null : getIntent().getData();
            String launchUrl = launchData != null && "personal-transit-alerts".equals(launchData.getFragment())
                    ? APP_URL + "#personal-transit-alerts"
                    : APP_URL;
            webView.loadUrl(launchUrl);
        }
    }


    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        Uri data = intent == null ? null : intent.getData();
        if (webView != null && data != null && "personal-transit-alerts".equals(data.getFragment())) {
            webView.evaluateJavascript("window.location.hash='personal-transit-alerts';", null);
        }
    }

    public final class GocharNativeBridge {
        @JavascriptInterface
        public boolean hasNotificationPermission() {
            return AlertScheduler.hasPermission(MainActivity.this);
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT < 33 || AlertScheduler.hasPermission(MainActivity.this)) {
                    dispatchNotificationPermission(true);
                    return;
                }
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 903);
            });
        }

        @JavascriptInterface
        public void scheduleNotifications(String eventsJson) {
            AlertScheduler.schedule(MainActivity.this, eventsJson);
        }
    }

    private void dispatchNotificationPermission(boolean granted) {
        if (webView == null) return;
        webView.post(() -> webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('gochar-notification-permission',{detail:{granted:"
                        + (granted ? "true" : "false") + "}}));",
                null
        ));
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 903) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            dispatchNotificationPermission(granted);
        }
    }

    private View createOfflinePanel() {
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setPadding(dp(32), dp(24), dp(32), dp(24));
        panel.setBackgroundColor(Color.rgb(9, 0, 31));

        TextView title = new TextView(this);
        title.setText("Unable to connect");
        title.setTextColor(Color.WHITE);
        title.setTextSize(22);
        title.setGravity(Gravity.CENTER);

        TextView detail = new TextView(this);
        detail.setText("Gochar needs an internet connection. Check your connection and try again.");
        detail.setTextColor(Color.rgb(190, 177, 211));
        detail.setTextSize(14);
        detail.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams detailParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        detailParams.setMargins(0, dp(12), 0, dp(20));
        panel.addView(title);
        panel.addView(detail, detailParams);

        Button retry = new Button(this);
        retry.setText("Retry");
        retry.setTextColor(Color.rgb(35, 13, 70));
        retry.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(240, 193, 78)));
        retry.setOnClickListener(v -> {
            offlinePanel.setVisibility(View.GONE);
            progress.setVisibility(View.VISIBLE);
            webView.loadUrl(APP_URL);
        });
        panel.addView(retry);
        return panel;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        if (webView != null) webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.setWebChromeClient(null);
            webView.setWebViewClient(null);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
