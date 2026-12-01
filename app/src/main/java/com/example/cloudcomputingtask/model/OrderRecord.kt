package com.example.cloudcomputingtask.model

import com.google.firebase.database.IgnoreExtraProperties

@IgnoreExtraProperties
data class OrderRecord(
    val id: String = "",
    val customerName: String = "",
    val shippingAddress: String = "",
    val productName: String = "",
    val price: Double = 0.0,
    val imageUrl: String = "",
    val timestamp: Long = System.currentTimeMillis()
)
