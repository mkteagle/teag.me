package me.teag.scanner.entry

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class ChallengeMessagingService : FirebaseMessagingService() {
  override fun onMessageReceived(message: RemoteMessage) {
    if (message.from == "/topics/${Challenge.TOPIC}" && message.data["kind"] == "challenge") {
      Challenge.receive(applicationContext, message.data)
    }
  }

  override fun onNewToken(token: String) {
    Challenge.syncTopic(applicationContext, tokenChanged = true)
  }
}
