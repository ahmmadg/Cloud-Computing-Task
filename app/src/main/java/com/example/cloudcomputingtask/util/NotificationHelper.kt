package com.example.cloudcomputingtask.util

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.example.cloudcomputingtask.MainActivity

object NotificationHelper {

    private const val CHECKOUT_CHANNEL_ID = "checkout_channel"
    private const val CHECKOUT_CHANNEL_NAME = "Checkout & Task Notifications"
    private const val CHECKOUT_CHANNEL_DESC = "Notifications sent upon completing checkout and tasks"

    const val FCM_CHANNEL_ID = "fcm_channel"
    private const val FCM_CHANNEL_NAME = "Cloud Push Notifications"
    private const val FCM_CHANNEL_DESC = "Remote push notifications received via Firebase Cloud Messaging"

    /** Creates notification channels required for local order alerts and FCM push messages. */
    fun createNotificationChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val notificationManager =
                context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            val checkoutChannel = NotificationChannel(
                CHECKOUT_CHANNEL_ID,
                CHECKOUT_CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = CHECKOUT_CHANNEL_DESC
            }

            val fcmChannel = NotificationChannel(
                FCM_CHANNEL_ID,
                FCM_CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = FCM_CHANNEL_DESC
            }

            notificationManager.createNotificationChannels(listOf(checkoutChannel, fcmChannel))
        }
    }

    fun sendOrderCompletedNotification(
        context: Context,
        customerName: String,
        productName: String
    ) {
        showNotification(
            context = context,
            channelId = CHECKOUT_CHANNEL_ID,
            title = "Order Placed - Task Completed!",
            body = "Thank you $customerName! Your order for '$productName' has been saved.",
            bigText = "Thank you $customerName!\nYour order for '$productName' was successfully processed, uploaded to Firebase, and the task is complete!"
        )
    }

    /** Displays a push notification received from Firebase Cloud Messaging. */
    fun sendCloudNotification(
        context: Context,
        title: String,
        body: String
    ) {
        showNotification(
            context = context,
            channelId = FCM_CHANNEL_ID,
            title = title,
            body = body,
            bigText = body
        )
    }

    private fun showNotification(
        context: Context,
        channelId: String,
        title: String,
        body: String,
        bigText: String
    ) {
        createNotificationChannel(context)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ActivityCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }

        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(bigText))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        with(NotificationManagerCompat.from(context)) {
            notify(System.currentTimeMillis().toInt(), builder.build())
        }
    }
}
