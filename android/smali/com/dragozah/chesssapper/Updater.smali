# Downloads the new APK with DownloadManager and opens the system installer when it is ready.
.class public Lcom/dragozah/chesssapper/Updater;
.super Landroid/content/BroadcastReceiver;

.field private id:J

.method public constructor <init>()V
    .locals 2
    invoke-direct {p0}, Landroid/content/BroadcastReceiver;-><init>()V
    const-wide/16 v0, -0x1
    iput-wide v0, p0, Lcom/dragozah/chesssapper/Updater;->id:J
    return-void
.end method

.method public static start(Landroid/content/Context;Ljava/lang/String;)V
    .locals 6
    const-string v0, "download"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/DownloadManager;

    new-instance v1, Landroid/app/DownloadManager$Request;
    invoke-static {p1}, Landroid/net/Uri;->parse(Ljava/lang/String;)Landroid/net/Uri;
    move-result-object v2
    invoke-direct {v1, v2}, Landroid/app/DownloadManager$Request;-><init>(Landroid/net/Uri;)V
    const-string v2, "application/vnd.android.package-archive"
    invoke-virtual {v1, v2}, Landroid/app/DownloadManager$Request;->setMimeType(Ljava/lang/String;)Landroid/app/DownloadManager$Request;
    const/4 v2, 0x1
    invoke-virtual {v1, v2}, Landroid/app/DownloadManager$Request;->setNotificationVisibility(I)Landroid/app/DownloadManager$Request;
    const/4 v2, 0x0
    const-string v3, "update.apk"
    invoke-virtual {v1, p0, v2, v3}, Landroid/app/DownloadManager$Request;->setDestinationInExternalFilesDir(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;)Landroid/app/DownloadManager$Request;

    new-instance v2, Lcom/dragozah/chesssapper/Updater;
    invoke-direct {v2}, Lcom/dragozah/chesssapper/Updater;-><init>()V
    new-instance v3, Landroid/content/IntentFilter;
    const-string v4, "android.intent.action.DOWNLOAD_COMPLETE"
    invoke-direct {v3, v4}, Landroid/content/IntentFilter;-><init>(Ljava/lang/String;)V
    invoke-virtual {p0, v2, v3}, Landroid/content/Context;->registerReceiver(Landroid/content/BroadcastReceiver;Landroid/content/IntentFilter;)Landroid/content/Intent;

    invoke-virtual {v0, v1}, Landroid/app/DownloadManager;->enqueue(Landroid/app/DownloadManager$Request;)J
    move-result-wide v4
    iput-wide v4, v2, Lcom/dragozah/chesssapper/Updater;->id:J
    return-void
.end method

.method public onReceive(Landroid/content/Context;Landroid/content/Intent;)V
    .locals 6
    const-string v0, "extra_download_id"
    const-wide/16 v1, -0x2
    invoke-virtual {p2, v0, v1, v2}, Landroid/content/Intent;->getLongExtra(Ljava/lang/String;J)J
    move-result-wide v0
    iget-wide v2, p0, Lcom/dragozah/chesssapper/Updater;->id:J
    cmp-long v4, v0, v2
    if-nez v4, :done

    :try_start
    invoke-virtual {p1, p0}, Landroid/content/Context;->unregisterReceiver(Landroid/content/BroadcastReceiver;)V
    const-string v4, "download"
    invoke-virtual {p1, v4}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v4
    check-cast v4, Landroid/app/DownloadManager;
    invoke-virtual {v4, v0, v1}, Landroid/app/DownloadManager;->getUriForDownloadedFile(J)Landroid/net/Uri;
    move-result-object v4
    if-eqz v4, :fail
    new-instance v0, Landroid/content/Intent;
    const-string v1, "android.intent.action.VIEW"
    invoke-direct {v0, v1}, Landroid/content/Intent;-><init>(Ljava/lang/String;)V
    const-string v1, "application/vnd.android.package-archive"
    invoke-virtual {v0, v4, v1}, Landroid/content/Intent;->setDataAndType(Landroid/net/Uri;Ljava/lang/String;)Landroid/content/Intent;
    const v1, 0x10000001
    invoke-virtual {v0, v1}, Landroid/content/Intent;->addFlags(I)Landroid/content/Intent;
    invoke-virtual {p1, v0}, Landroid/content/Context;->startActivity(Landroid/content/Intent;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :fail
    return-void

    :fail
    const-string v0, "Не получилось обновить. Проверь интернет и попробуй ещё раз."
    const/4 v1, 0x1
    invoke-static {p1, v0, v1}, Landroid/widget/Toast;->makeText(Landroid/content/Context;Ljava/lang/CharSequence;I)Landroid/widget/Toast;
    move-result-object v0
    invoke-virtual {v0}, Landroid/widget/Toast;->show()V
    :done
    return-void
.end method
