package com.example.cloudcomputingtask

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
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

                    when (val screen = currentScreen) {
                        is Screen.Products -> {
                            ProductsScreen(
                                onBuyProduct = { selectedProduct ->
                                    currentScreen = Screen.Checkout(selectedProduct)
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
