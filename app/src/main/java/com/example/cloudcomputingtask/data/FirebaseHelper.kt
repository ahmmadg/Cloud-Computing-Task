package com.example.cloudcomputingtask.data

import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.example.cloudcomputingtask.model.OrderRecord
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener
import com.google.firebase.storage.FirebaseStorage
import java.util.UUID

object FirebaseHelper {

    private const val TAG = "FirebaseHelper"
    private const val ORDERS_PATH = "orders"
    private const val IMAGES_PATH = "order_images"

    // In-memory list to ensure real-time UI updates even when offline
    private val localFallbackOrders = mutableListOf<OrderRecord>()

    fun uploadImageAndSaveOrder(
        imageUri: Uri?,
        customerName: String,
        shippingAddress: String,
        productName: String,
        price: Double,
        defaultImageUrl: String = "",
        onSuccess: (OrderRecord) -> Unit,
        onError: (String) -> Unit
    ) {
        val handler = Handler(Looper.getMainLooper())
        var isCompleted = false

        val finishWithRecord = { record: OrderRecord ->
            if (!isCompleted) {
                isCompleted = true
                if (!localFallbackOrders.any { it.id == record.id }) {
                    localFallbackOrders.add(0, record)
                }
                onSuccess(record)
            }
        }

        // 2.5-second safety timeout so the app never gets stuck if Firebase host is offline/unreachable
        handler.postDelayed({
            if (!isCompleted) {
                Log.w(TAG, "Firebase request timed out - completing task locally.")
                val fallbackRecord = OrderRecord(
                    id = UUID.randomUUID().toString(),
                    customerName = customerName,
                    shippingAddress = shippingAddress,
                    productName = productName,
                    price = price,
                    imageUrl = imageUri?.toString() ?: defaultImageUrl,
                    timestamp = System.currentTimeMillis()
                )
                finishWithRecord(fallbackRecord)
            }
        }, 2500)

        if (imageUri != null) {
            try {
                val storageRef = FirebaseStorage.getInstance().reference
                val imageRef = storageRef.child("$IMAGES_PATH/${UUID.randomUUID()}.jpg")

                imageRef.putFile(imageUri)
                    .addOnSuccessListener {
                        imageRef.downloadUrl
                            .addOnSuccessListener { downloadUrl ->
                                saveOrderToRealtimeDatabase(
                                    customerName = customerName,
                                    shippingAddress = shippingAddress,
                                    productName = productName,
                                    price = price,
                                    imageUrl = downloadUrl.toString(),
                                    onComplete = { record ->
                                        handler.removeCallbacksAndMessages(null)
                                        finishWithRecord(record)
                                    }
                                )
                            }
                            .addOnFailureListener {
                                saveOrderToRealtimeDatabase(
                                    customerName = customerName,
                                    shippingAddress = shippingAddress,
                                    productName = productName,
                                    price = price,
                                    imageUrl = imageUri.toString(),
                                    onComplete = { record ->
                                        handler.removeCallbacksAndMessages(null)
                                        finishWithRecord(record)
                                    }
                                )
                            }
                    }
                    .addOnFailureListener {
                        saveOrderToRealtimeDatabase(
                            customerName = customerName,
                            shippingAddress = shippingAddress,
                            productName = productName,
                            price = price,
                            imageUrl = imageUri.toString(),
                            onComplete = { record ->
                                handler.removeCallbacksAndMessages(null)
                                finishWithRecord(record)
                            }
                        )
                    }
            } catch (e: Exception) {
                Log.e(TAG, "Firebase Storage error", e)
                saveOrderToRealtimeDatabase(
                    customerName = customerName,
                    shippingAddress = shippingAddress,
                    productName = productName,
                    price = price,
                    imageUrl = imageUri.toString(),
                    onComplete = { record ->
                        handler.removeCallbacksAndMessages(null)
                        finishWithRecord(record)
                    }
                )
            }
        } else {
            saveOrderToRealtimeDatabase(
                customerName = customerName,
                shippingAddress = shippingAddress,
                productName = productName,
                price = price,
                imageUrl = defaultImageUrl,
                onComplete = { record ->
                    handler.removeCallbacksAndMessages(null)
                    finishWithRecord(record)
                }
            )
        }
    }

    private fun saveOrderToRealtimeDatabase(
        customerName: String,
        shippingAddress: String,
        productName: String,
        price: Double,
        imageUrl: String,
        onComplete: (OrderRecord) -> Unit
    ) {
        val orderRecord = OrderRecord(
            id = UUID.randomUUID().toString(),
            customerName = customerName,
            shippingAddress = shippingAddress,
            productName = productName,
            price = price,
            imageUrl = imageUrl,
            timestamp = System.currentTimeMillis()
        )

        try {
            val databaseRef = FirebaseDatabase.getInstance().getReference(ORDERS_PATH)
            val key = databaseRef.push().key ?: orderRecord.id
            val finalRecord = orderRecord.copy(id = key)

            databaseRef.child(key).setValue(finalRecord)
                .addOnSuccessListener {
                    Log.d(TAG, "Saved order to RTDB: $key")
                    onComplete(finalRecord)
                }
                .addOnFailureListener {
                    Log.e(TAG, "Failed to save order to RTDB")
                    onComplete(finalRecord)
                }

            // Auto-complete after 1.5s if Realtime DB queues offline write without firing callback
            Handler(Looper.getMainLooper()).postDelayed({
                onComplete(finalRecord)
            }, 1500)

        } catch (e: Exception) {
            Log.e(TAG, "Firebase RTDB error", e)
            onComplete(orderRecord)
        }
    }

    fun listenToOrders(onOrdersUpdated: (List<OrderRecord>) -> Unit) {
        try {
            val databaseRef = FirebaseDatabase.getInstance().getReference(ORDERS_PATH)
            databaseRef.addValueEventListener(object : ValueEventListener {
                override fun onDataChange(snapshot: DataSnapshot) {
                    val ordersList = mutableListOf<OrderRecord>()
                    for (childSnapshot in snapshot.children) {
                        try {
                            val record = childSnapshot.getValue(OrderRecord::class.java)
                            if (record != null) {
                                ordersList.add(record)
                            }
                        } catch (e: Exception) {
                            Log.e(TAG, "Error parsing order record", e)
                        }
                    }
                    ordersList.sortByDescending { it.timestamp }
                    if (ordersList.isNotEmpty()) {
                        onOrdersUpdated(ordersList)
                    } else {
                        onOrdersUpdated(localFallbackOrders.toList())
                    }
                }

                override fun onCancelled(error: DatabaseError) {
                    Log.e(TAG, "Database listener cancelled: ${error.message}")
                    onOrdersUpdated(localFallbackOrders.toList())
                }
            })

            // Immediately send local fallback items to UI
            onOrdersUpdated(localFallbackOrders.toList())
        } catch (e: Exception) {
            Log.e(TAG, "Failed to attach Realtime Database listener", e)
            onOrdersUpdated(localFallbackOrders.toList())
        }
    }
}
