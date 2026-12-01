package com.example.cloudcomputingtask.util

import android.util.Log
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

/** Receives Firebase Cloud Messaging push notifications and displays them via NotificationHelper. */
class MyFirebaseMessagingService : FirebaseMessagingService() {

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)

        val title = remoteMessage.notification?.title
            ?: remoteMessage.data["title"]
            ?: "Cloud Notification"
        val body = remoteMessage.notification?.body
            ?: remoteMessage.data["body"]
            ?: "You received a new cloud message."

        NotificationHelper.sendCloudNotification(
            context = this,
            title = title,
            body = body
        )
    }

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        Log.d(TAG, "Refreshed FCM token: $token")
    }

    companion object {
        private const val TAG = "FCMService"
    }
}
