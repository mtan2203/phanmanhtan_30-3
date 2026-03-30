var express = require("express");
var router = express.Router();
let messageModel = require("../schemas/messages");
let { checkLogin } = require('../utils/authHandler.js');
const mongoose = require("mongoose");

// GET / : Lấy message cuối cùng của mỗi user mà user hiện tại nhắn tin hoặc user khác nhắn cho user hiện tại
router.get("/", checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.userId;
        let currentObjectId = new mongoose.Types.ObjectId(currentUserId);

        let latestMessages = await messageModel.aggregate([
            {
                $match: {
                    $or: [
                        { from: currentObjectId },
                        { to: currentObjectId }
                    ]
                }
            },
            {
                $sort: { createdAt: -1 } 
            },
            {
                $group: {
                    _id: {
                        $cond: [
                            { $eq: ["$from", currentObjectId] },
                            "$to",
                            "$from"
                        ]
                    },
                    latestMessage: { $first: "$$ROOT" }
                }
            },
            {
                $replaceRoot: { newRoot: "$latestMessage" }
            },
            {
                $sort: { createdAt: -1 } 
            }
        ]);

        await messageModel.populate(latestMessages, { path: "from to", select: "username fullName avatarUrl" });

        res.send(latestMessages);
    } catch (err) {
        res.status(400).send({ message: err.message });
    }
});

// GET /:userID : Lấy toàn bộ message from: user hiện tại, to :userID và from: userID và to:user hiện tại
router.get("/:userID", checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.userId;
        let otherUserId = req.params.userID;

        let messages = await messageModel.find({
            $or: [
                { from: currentUserId, to: otherUserId },
                { from: otherUserId, to: currentUserId }
            ]
        })
        .sort({ createdAt: 1 })
        .populate("from to", "username fullName avatarUrl");

        res.send(messages);
    } catch (err) {
        res.status(400).send({ message: err.message });
    }
});

// POST / : Gửi message mới (text hoặc file)
router.post("/", checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.userId;
        let { type, text, to } = req.body;

        if (!type || !text || !to) {
            return res.status(400).send({ message: "type, text và to là bắt buộc" });
        }

        let newMessage = new messageModel({
            from: currentUserId,
            to: to,
            messageContent: {
                type: type,
                text: text
            }
        });

        let savedMessage = await newMessage.save();
        savedMessage = await savedMessage.populate("from to", "username fullName avatarUrl");

        res.send(savedMessage);
    } catch (err) {
        res.status(400).send({ message: err.message });
    }
});

module.exports = router;
