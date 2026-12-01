package com.example.cloudcomputingtask

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.core.content.ContextCompat
import com.example.cloudcomputingtask.model.Product
import com.example.cloudcomputingtask.ui.CheckoutScreen
import com.example.cloudcomputingtask.ui.ProductsScreen
import com.example.cloudcomputingtask.ui.theme.CloudComputingTaskTheme
import com.example.cloudcomputingtask.util.NotificationHelper
import com.google.firebase.messaging.FirebaseMessaging

sealed class Screen {
    object Products : Screen()
    data class Checkout(val product: Product) : Screen()
}

class MainActivity : ComponentActivity() {

    private val requestNotificationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ -> }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        // Initialize Notification Channel
        NotificationHelper.createNotificationChannel(this)

        // Request POST_NOTIFICATIONS permission for Android 13+
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.POST_NOTIFICATIONS
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                requestNotificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }

        setContent {
            CloudComputingTaskTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    var currentScreen by remember { mutableStateOf<Screen>(Screen.Products) }
                    var selectedTab by remember { mutableIntStateOf(0) }
                    var fcmToken by remember { mutableStateOf<String?>(null) }

                    LaunchedEffect(Unit) {
                        FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                            if (task.isSuccessful) {
                                fcmToken = task.result
                                Log.d("FCMToken", "FCM Token: ${task.result}")
                            } else {
                                Log.w("FCMToken", "Fetching FCM token failed", task.exception)
                            }
                        }
                    }

                    when (val screen = currentScreen) {
                        is Screen.Products -> {
                            ProductsScreen(
                                selectedTab = selectedTab,
                                onTabSelected = { selectedTab = it },
                                onBuyProduct = { selectedProduct ->
                                    currentScreen = Screen.Checkout(selectedProduct)
                                },
                                onCopyFcmToken = {
                                    val token = fcmToken
                                    if (token.isNullOrEmpty()) {
                                        Toast.makeText(this@MainActivity, "FCM token not ready yet", Toast.LENGTH_SHORT).show()
                                    } else {
                                        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                        clipboard.setPrimaryClip(ClipData.newPlainText("FCM Token", token))
                                        Toast.makeText(this@MainActivity, "FCM token copied!", Toast.LENGTH_SHORT).show()
                                    }
                                }
                            )
                        }
                        is Screen.Checkout -> {
                            CheckoutScreen(
                                product = screen.product,
                                onBack = {
                                    currentScreen = Screen.Products
                                },
                                onOrderSubmitted = {
                                    selectedTab = 1
                                    currentScreen = Screen.Products
                                }
                            )
                        }
                    }
                }
            }
        }
    }
}
