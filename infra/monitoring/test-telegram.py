import unittest
from unittest.mock import patch
import telegram_menu as bot
import telegram_snapshot as snapshot


class MenuTest(unittest.TestCase):
    def setUp(self):
        self.msg = dict(chat=dict(type="private", id=42), message_id=7,
                        text="/start", **{"from": {"id": 42}})

    @patch.object(bot, "api")
    def test_only_private_owner(self, api):
        bot.handle({"message": self.msg}, 12)
        self.msg["chat"]["type"] = "group"
        bot.handle({"message": self.msg}, 42)
        api.assert_not_called()

    @patch.object(bot, "api")
    def test_callbacks(self, api):
        cb = dict(id="x", message=self.msg, data="home", **{"from": {"id": 9}})
        bot.handle({"callback_query": cb}, 42)
        api.assert_not_called()
        cb["from"]["id"] = 42
        cb["data"] = "restart"
        bot.handle({"callback_query": cb}, 42)
        api.assert_not_called()
        cb["data"] = "home"
        bot.handle({"callback_query": cb}, 42)
        self.assertEqual(api.call_args.args[0], "editMessageText")

    @patch.object(snapshot, "query", return_value=[])
    def test_missing_data(self, query):
        self.assertIn("thiếu", snapshot.render("services"))
        self.assertNotIn("🟢", snapshot.render("services"))

    @patch.object(bot, "api")
    def test_start(self, api):
        bot.handle({"message": self.msg}, 42)
        self.assertEqual(api.call_args.args[0], "sendMessage")
        self.assertIn("inline_keyboard", api.call_args.kwargs["reply_markup"])

    @patch.object(bot, "api")
    def test_protected_and_no_repairing(self, api):
        self.msg["text"] = "/start old-pairing-code"
        bot.handle({"message": self.msg}, 42)
        api.assert_not_called()
        self.msg["text"] = "/menu"
        bot.handle({"message": self.msg}, 42)
        self.assertTrue(api.call_args.kwargs["protect_content"])

    @patch.object(bot, "api")
    def test_reject_group_forward_and_different_chat(self, api):
        for chat_type, peer in (("group", 42), ("private", 7)):
            self.msg["chat"] = {"type": chat_type, "id": peer}
            bot.handle({"message": self.msg}, 42)
            bot.handle({"callback_query": {"message": self.msg, "from":{"id":42},
                                           "id":"x","data":"home"}}, 42)
        self.msg.update(chat=dict(type="private",id=42), forward_origin={})
        bot.handle({"message": self.msg}, 42)
        api.assert_not_called()

    def test_stale_snapshot(self):
        with patch.object(bot.Path, "read_text", return_value='{"time":1,"services":"OK"}'):
            self.assertNotIn("OK", bot.render("services"))

    @patch.object(bot, "api")
    def test_teammate_private_and_revoke(self, api):
        import tempfile
        with tempfile.TemporaryDirectory() as folder, patch.object(bot, "MEMBER", bot.Path(folder)/"member"):
            bot.MEMBER.write_text("42")
            bot.handle({"message": self.msg}, 12)
            self.assertEqual(api.call_args.kwargs["chat_id"], 42)
            api.reset_mock()
            cb = {"message": self.msg, "from":{"id":12}, "id":"x","data":"home"}
            bot.handle({"callback_query": cb}, 12)
            api.assert_not_called()
            cb["from"]["id"] = 42
            bot.handle({"callback_query": cb}, 12)
            self.assertEqual(api.call_args.kwargs["chat_id"], 42)
            api.reset_mock()
            bot.MEMBER.write_text("42,23")
            bot.handle({"message": self.msg}, 12)
            bot.MEMBER.unlink()
            bot.handle({"callback_query": cb}, 12)
            api.assert_not_called()
