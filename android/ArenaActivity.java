package app.overplay.arena;

import android.app.Activity;
import android.animation.ObjectAnimator;
import android.graphics.drawable.GradientDrawable;
import android.view.animation.DecelerateInterpolator;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.*;

public final class ArenaActivity extends Activity {
  private static final String HOME = "https://overplay-arena-player-onrw.onrender.com/";
  private FrameLayout root;
  private WebView web;
  private LinearLayout cover;
  private TextView message;
  private ProgressBar wheel;
  private Button retry;
  private boolean failed;
  private ObjectAnimator logoPulse;
  private View full;
  private WebChromeClient.CustomViewCallback callback;
  private final Runnable slow = () -> {
    if (cover.getVisibility() == View.VISIBLE && !failed) {
      message.setText("Still connecting. Check your internet connection.");
      retry.setVisibility(View.VISIBLE);
    }
  };

  private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
  private void loading() {
    failed = false;
    cover.animate().cancel(); cover.setAlpha(1f);
    cover.setVisibility(View.VISIBLE);
    logoPulse.start();
    wheel.setVisibility(View.VISIBLE);
    retry.setVisibility(View.GONE);
    message.setText("Connecting to the arena…");
    root.removeCallbacks(slow);
    root.postDelayed(slow, 15000);
  }
  private void unavailable() {
    failed = true; logoPulse.cancel();
    cover.setVisibility(View.VISIBLE);
    wheel.setVisibility(View.GONE);
    message.setText("Unable to reach OverPlay. Check your connection and try again.");
    retry.setVisibility(View.VISIBLE);
  }
  private boolean trusted(Uri url) {
    return "https".equals(url.getScheme()) && "overplay-arena-player-onrw.onrender.com".equals(url.getAuthority());
  }
  @Override public void onCreate(Bundle saved) {
    super.onCreate(saved);
    root = new FrameLayout(this);
    root.setBackgroundColor(Color.rgb(8,102,83));
    if (Build.VERSION.SDK_INT >= 35) {
      root.setOnApplyWindowInsetsListener((view,insets) -> {
        android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
        view.setPadding(bars.left,bars.top,bars.right,bars.bottom);
        return WindowInsets.CONSUMED;
      });
    }
    web = new WebView(this);
    root.addView(web);
    cover = new LinearLayout(this);
    cover.setOrientation(LinearLayout.VERTICAL);
    GradientDrawable backdrop = new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{0xff075d4d,0xff092c2b,0xff071c20});
    cover.setBackground(backdrop);
    cover.setGravity(Gravity.CENTER);
    cover.setPadding(dp(26),0,dp(26),0);
    cover.setClickable(true);
    ImageView mark = new ImageView(this);
    mark.setImageResource(R.drawable.arena);
    cover.addView(mark,dp(124),dp(124));
    logoPulse=ObjectAnimator.ofFloat(mark,"translationY",0,-dp(6),0);
    logoPulse.setRepeatCount(ObjectAnimator.INFINITE);
    logoPulse.setDuration(1850);
    mark.setAlpha(0f);mark.setScaleX(.78f);mark.setScaleY(.78f);
    mark.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(450).setInterpolator(new DecelerateInterpolator());
    TextView brand = new TextView(this);
    brand.setText("OVERPLAY ARENA");
    brand.setTextColor(Color.WHITE);
    brand.setTypeface(Typeface.DEFAULT, Typeface.BOLD_ITALIC);
    brand.setTextSize(23);brand.setLetterSpacing(.045f);
    cover.addView(brand);
    message = new TextView(this);
    message.setTextColor(0xffc3e1dc);message.setTextSize(13);
    message.setGravity(Gravity.CENTER);
    message.setPadding(0,dp(12),0,dp(20));
    cover.addView(message);
    wheel = new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
    wheel.setIndeterminate(false);wheel.setMax(100);
    wheel.setProgressTintList(android.content.res.ColorStateList.valueOf(0xffffda38));
    wheel.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(0xff29524d));
    cover.addView(wheel,dp(192),dp(8));
    retry = new Button(this);
    retry.setText("Try again");
    retry.setOnClickListener(v -> { loading(); web.loadUrl(HOME); });
    cover.addView(retry);
    root.addView(cover);
    setContentView(root);

    WebSettings opts = web.getSettings();
    opts.setJavaScriptEnabled(true);
    opts.setDomStorageEnabled(true);
    opts.setAllowFileAccess(false);
    opts.setAllowContentAccess(false);
    opts.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    opts.setSafeBrowsingEnabled(true);
    opts.setUserAgentString(opts.getUserAgentString()+" OverPlayAndroid/1.0");
    CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
    web.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r) { return !trusted(r.getUrl()); }
      @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e) {
        if (r.isForMainFrame()) unavailable();
      }
      @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse response) {
        if (r.isForMainFrame()) unavailable();
      }
      @Override public void onPageFinished(WebView v,String url) {
        if (!failed && trusted(Uri.parse(url))) {
          root.removeCallbacks(slow);
          cover.animate().alpha(0f).setDuration(310).withEndAction(()->{
            logoPulse.cancel();cover.setVisibility(View.GONE);
          });
        }
      }
    });
    web.setWebChromeClient(new WebChromeClient(){
      @Override public void onProgressChanged(WebView v,int percent) {
        wheel.setProgress(percent,true);
        if (!failed && percent>=70 && percent<100) message.setText("Preparing your games…");
      }
      @Override public void onShowCustomView(View view,CustomViewCallback cb) {
        if (full!=null) { cb.onCustomViewHidden(); return; }
        full=view; callback=cb;
        root.addView(view);
      }
      @Override public void onHideCustomView(){ closeFull(); }
    });
    loading();
    web.loadUrl(HOME);
  }
  private void closeFull(){
    if (full==null) return;
    root.removeView(full); full=null;
    WebChromeClient.CustomViewCallback old=callback;callback=null;
    old.onCustomViewHidden();
  }
  @Override public void onBackPressed(){
    if (full!=null) closeFull();
    else if (!failed && web.canGoBack()) web.goBack();
    else finish();
  }
  @Override protected void onPause(){
    web.onPause(); CookieManager.getInstance().flush(); super.onPause();
  }
  @Override protected void onResume(){ super.onResume(); web.onResume(); }
  @Override protected void onDestroy(){
    logoPulse.cancel();root.removeCallbacks(slow); closeFull(); root.removeView(web); web.destroy(); super.onDestroy();
  }
}
