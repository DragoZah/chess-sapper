# Downloads the new APK with DownloadManager. The page polls status() and calls install().
.class public Lcom/dragozah/chesssapper/Updater;
.super Ljava/lang/Object;

.field static ctx:Landroid/content/Context;
.field static id:J

.method public static start(Landroid/content/Context;Ljava/lang/String;)V
    .locals 6
    sput-object p0, Lcom/dragozah/chesssapper/Updater;->ctx:Landroid/content/Context;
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
    invoke-virtual {v0, v1}, Landroid/app/DownloadManager;->enqueue(Landroid/app/DownloadManager$Request;)J
    move-result-wide v4
    sput-wide v4, Lcom/dragozah/chesssapper/Updater;->id:J
    return-void
.end method

# "ok", "run:<state>" or "err:<reason>"
.method public static status()Ljava/lang/String;
    .locals 6
    :try_start
    sget-object v0, Lcom/dragozah/chesssapper/Updater;->ctx:Landroid/content/Context;
    const-string v1, "download"
    invoke-virtual {v0, v1}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/DownloadManager;
    new-instance v1, Landroid/app/DownloadManager$Query;
    invoke-direct {v1}, Landroid/app/DownloadManager$Query;-><init>()V
    const/4 v2, 0x1
    new-array v2, v2, [J
    const/4 v3, 0x0
    sget-wide v4, Lcom/dragozah/chesssapper/Updater;->id:J
    aput-wide v4, v2, v3
    invoke-virtual {v1, v2}, Landroid/app/DownloadManager$Query;->setFilterById([J)Landroid/app/DownloadManager$Query;
    invoke-virtual {v0, v1}, Landroid/app/DownloadManager;->query(Landroid/app/DownloadManager$Query;)Landroid/database/Cursor;
    move-result-object v0
    invoke-interface {v0}, Landroid/database/Cursor;->moveToFirst()Z
    move-result v1
    if-nez v1, :found
    invoke-interface {v0}, Landroid/database/Cursor;->close()V
    const-string v0, "err:загрузка пропала"
    return-object v0
    :found
    const-string v1, "status"
    invoke-interface {v0, v1}, Landroid/database/Cursor;->getColumnIndex(Ljava/lang/String;)I
    move-result v1
    invoke-interface {v0, v1}, Landroid/database/Cursor;->getInt(I)I
    move-result v2
    const-string v1, "reason"
    invoke-interface {v0, v1}, Landroid/database/Cursor;->getColumnIndex(Ljava/lang/String;)I
    move-result v1
    invoke-interface {v0, v1}, Landroid/database/Cursor;->getInt(I)I
    move-result v3
    invoke-interface {v0}, Landroid/database/Cursor;->close()V
    const/16 v1, 0x8
    if-ne v2, v1, :notok
    const-string v0, "ok"
    return-object v0
    :notok
    const-string v0, "run:"
    const/16 v1, 0x10
    if-ne v2, v1, :fmt
    const-string v0, "err:"
    move v2, v3
    :fmt
    invoke-static {v2}, Ljava/lang/String;->valueOf(I)Ljava/lang/String;
    move-result-object v1
    invoke-virtual {v0, v1}, Ljava/lang/String;->concat(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v0
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :fail
    return-object v0
    :fail
    move-exception v0
    invoke-virtual {v0}, Ljava/lang/Throwable;->toString()Ljava/lang/String;
    move-result-object v0
    const-string v1, "err:"
    invoke-virtual {v1, v0}, Ljava/lang/String;->concat(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v0
    return-object v0
.end method

# "started", "perm" (sent the user to the permission screen) or "err:<reason>"
.method public static install()Ljava/lang/String;
    .locals 6
    :try_start
    sget-object v0, Lcom/dragozah/chesssapper/Updater;->ctx:Landroid/content/Context;
    sget v1, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v2, 0x1a
    if-lt v1, v2, :allowed
    invoke-virtual {v0}, Landroid/content/Context;->getPackageManager()Landroid/content/pm/PackageManager;
    move-result-object v1
    invoke-virtual {v1}, Landroid/content/pm/PackageManager;->canRequestPackageInstalls()Z
    move-result v1
    if-nez v1, :allowed
    new-instance v1, Landroid/content/Intent;
    const-string v2, "android.settings.MANAGE_UNKNOWN_APP_SOURCES"
    const-string v3, "package:com.dragozah.chesssapper"
    invoke-static {v3}, Landroid/net/Uri;->parse(Ljava/lang/String;)Landroid/net/Uri;
    move-result-object v3
    invoke-direct {v1, v2, v3}, Landroid/content/Intent;-><init>(Ljava/lang/String;Landroid/net/Uri;)V
    const/high16 v2, 0x10000000
    invoke-virtual {v1, v2}, Landroid/content/Intent;->addFlags(I)Landroid/content/Intent;
    invoke-virtual {v0, v1}, Landroid/content/Context;->startActivity(Landroid/content/Intent;)V
    const-string v0, "perm"
    return-object v0
    :allowed
    const-string v1, "download"
    invoke-virtual {v0, v1}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v1
    check-cast v1, Landroid/app/DownloadManager;
    sget-wide v2, Lcom/dragozah/chesssapper/Updater;->id:J
    invoke-virtual {v1, v2, v3}, Landroid/app/DownloadManager;->getUriForDownloadedFile(J)Landroid/net/Uri;
    move-result-object v1
    if-nez v1, :have
    const-string v0, "err:файл не найден"
    return-object v0
    :have
    new-instance v2, Landroid/content/Intent;
    const-string v3, "android.intent.action.VIEW"
    invoke-direct {v2, v3}, Landroid/content/Intent;-><init>(Ljava/lang/String;)V
    const-string v3, "application/vnd.android.package-archive"
    invoke-virtual {v2, v1, v3}, Landroid/content/Intent;->setDataAndType(Landroid/net/Uri;Ljava/lang/String;)Landroid/content/Intent;
    const v3, 0x10000001
    invoke-virtual {v2, v3}, Landroid/content/Intent;->addFlags(I)Landroid/content/Intent;
    invoke-virtual {v0, v2}, Landroid/content/Context;->startActivity(Landroid/content/Intent;)V
    const-string v0, "started"
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :fail
    return-object v0
    :fail
    move-exception v0
    invoke-virtual {v0}, Ljava/lang/Throwable;->toString()Ljava/lang/String;
    move-result-object v0
    const-string v1, "err:"
    invoke-virtual {v1, v0}, Ljava/lang/String;->concat(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v0
    return-object v0
.end method
