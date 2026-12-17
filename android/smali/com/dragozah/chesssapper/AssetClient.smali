.class public Lcom/dragozah/chesssapper/AssetClient;
.super Landroid/webkit/WebViewClient;

.field private final assets:Landroid/content/res/AssetManager;

.method public constructor <init>(Landroid/content/res/AssetManager;)V
    .locals 0
    invoke-direct {p0}, Landroid/webkit/WebViewClient;-><init>()V
    iput-object p1, p0, Lcom/dragozah/chesssapper/AssetClient;->assets:Landroid/content/res/AssetManager;
    return-void
.end method

# Links that leave the app (the update button) open in the phone's browser.
.method public shouldOverrideUrlLoading(Landroid/webkit/WebView;Ljava/lang/String;)Z
    .locals 4
    const-string v0, "https://app.local/"
    invoke-virtual {p2, v0}, Ljava/lang/String;->startsWith(Ljava/lang/String;)Z
    move-result v0
    if-eqz v0, :external
    const/4 v0, 0x0
    return v0
    :external
    # our own release APK: download and install inside the app; on any error fall through to the browser
    const-string v0, "https://raw.githubusercontent.com/DragoZah/chess-sapper/main/dist/"
    invoke-virtual {p2, v0}, Ljava/lang/String;->startsWith(Ljava/lang/String;)Z
    move-result v0
    if-eqz v0, :browser
    :try_update
    invoke-virtual {p1}, Landroid/webkit/WebView;->getContext()Landroid/content/Context;
    move-result-object v0
    invoke-static {v0, p2}, Lcom/dragozah/chesssapper/Updater;->start(Landroid/content/Context;Ljava/lang/String;)V
    :try_update_end
    .catch Ljava/lang/Throwable; {:try_update .. :try_update_end} :browser
    const/4 v0, 0x1
    return v0
    :browser
    new-instance v0, Landroid/content/Intent;
    const-string v1, "android.intent.action.VIEW"
    invoke-static {p2}, Landroid/net/Uri;->parse(Ljava/lang/String;)Landroid/net/Uri;
    move-result-object v2
    invoke-direct {v0, v1, v2}, Landroid/content/Intent;-><init>(Ljava/lang/String;Landroid/net/Uri;)V
    invoke-virtual {p1}, Landroid/webkit/WebView;->getContext()Landroid/content/Context;
    move-result-object v3
    invoke-virtual {v3, v0}, Landroid/content/Context;->startActivity(Landroid/content/Intent;)V
    const/4 v0, 0x1
    return v0
.end method

# Serves https://app.local/<file> from the APK's assets folder.
.method public shouldInterceptRequest(Landroid/webkit/WebView;Ljava/lang/String;)Landroid/webkit/WebResourceResponse;
    .locals 6
    const-string v0, "https://app.local/"
    invoke-virtual {p2, v0}, Ljava/lang/String;->startsWith(Ljava/lang/String;)Z
    move-result v1
    if-eqz v1, :none
    invoke-virtual {v0}, Ljava/lang/String;->length()I
    move-result v1
    invoke-virtual {p2, v1}, Ljava/lang/String;->substring(I)Ljava/lang/String;
    move-result-object v0

    const-string v2, "__update/status"
    invoke-virtual {v0, v2}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v2
    if-eqz v2, :not_status
    invoke-static {}, Lcom/dragozah/chesssapper/Updater;->status()Ljava/lang/String;
    move-result-object v0
    goto :text
    :not_status
    const-string v2, "__update/install"
    invoke-virtual {v0, v2}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v2
    if-eqz v2, :not_install
    invoke-static {}, Lcom/dragozah/chesssapper/Updater;->install()Ljava/lang/String;
    move-result-object v0
    :text
    const-string v2, "UTF-8"
    invoke-virtual {v0, v2}, Ljava/lang/String;->getBytes(Ljava/lang/String;)[B
    move-result-object v0
    new-instance v3, Ljava/io/ByteArrayInputStream;
    invoke-direct {v3, v0}, Ljava/io/ByteArrayInputStream;-><init>([B)V
    new-instance v4, Landroid/webkit/WebResourceResponse;
    const-string v5, "text/plain"
    invoke-direct {v4, v5, v2, v3}, Landroid/webkit/WebResourceResponse;-><init>(Ljava/lang/String;Ljava/lang/String;Ljava/io/InputStream;)V
    return-object v4
    :not_install

    const-string v2, "text/html"
    const-string v3, ".js"
    invoke-virtual {v0, v3}, Ljava/lang/String;->endsWith(Ljava/lang/String;)Z
    move-result v3
    if-eqz v3, :notjs
    const-string v2, "text/javascript"
    :notjs
    const-string v3, ".wasm"
    invoke-virtual {v0, v3}, Ljava/lang/String;->endsWith(Ljava/lang/String;)Z
    move-result v3
    if-eqz v3, :open
    const-string v2, "application/wasm"

    :open
    :try_start
    iget-object v3, p0, Lcom/dragozah/chesssapper/AssetClient;->assets:Landroid/content/res/AssetManager;
    invoke-virtual {v3, v0}, Landroid/content/res/AssetManager;->open(Ljava/lang/String;)Ljava/io/InputStream;
    move-result-object v3
    new-instance v4, Landroid/webkit/WebResourceResponse;
    const-string v5, "UTF-8"
    invoke-direct {v4, v2, v5, v3}, Landroid/webkit/WebResourceResponse;-><init>(Ljava/lang/String;Ljava/lang/String;Ljava/io/InputStream;)V
    :try_end
    .catch Ljava/io/IOException; {:try_start .. :try_end} :none
    return-object v4

    :none
    const/4 v0, 0x0
    return-object v0
.end method
