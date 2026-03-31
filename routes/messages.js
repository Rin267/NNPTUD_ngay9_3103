const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const mongoose = require("mongoose");
const messageSchema = require("../schemas/messages");
const { CheckLogin } = require("../utils/authHandler");

// Cấu hình multer để upload file vào public/uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, "../public/uploads"));
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});
const upload = multer({ storage: storage });

// GET "/" - Lấy message cuối cùng của mỗi cuộc hội thoại mà user hiện tại tham gia
router.get("/", CheckLogin, async function (req, res) {
  try {
    let currentUserId = new mongoose.Types.ObjectId(req.user._id);

    let result = await messageSchema.aggregate([
      // 1. Lọc message có liên quan đến user hiện tại
      {
        $match: {
          $or: [{ from: currentUserId }, { to: currentUserId }],
        },
      },
      // 2. Sắp xếp theo thời gian mới nhất
      { $sort: { createdAt: -1 } },
      // 3. Tạo field conversationPartner (người còn lại trong cuộc hội thoại)
      {
        $addFields: {
          conversationPartner: {
            $cond: {
              if: { $eq: ["$from", currentUserId] },
              then: "$to",
              else: "$from",
            },
          },
        },
      },
      // 4. Group theo conversationPartner, lấy message đầu tiên (mới nhất)
      {
        $group: {
          _id: "$conversationPartner",
          lastMessage: { $first: "$$ROOT" },
        },
      },
      // 5. Lookup thông tin user partner
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "partnerInfo",
        },
      },
      { $unwind: "$partnerInfo" },
      // 6. Định dạng kết quả
      {
        $project: {
          _id: 0,
          partner: {
            _id: "$partnerInfo._id",
            username: "$partnerInfo.username",
            email: "$partnerInfo.email",
            fullName: "$partnerInfo.fullName",
            avatarUrl: "$partnerInfo.avatarUrl",
          },
          lastMessage: {
            _id: "$lastMessage._id",
            from: "$lastMessage.from",
            to: "$lastMessage.to",
            messageContent: "$lastMessage.messageContent",
            createdAt: "$lastMessage.createdAt",
          },
        },
      },
    ]);

    res.send(result);
  } catch (error) {
    res.status(500).send({ message: error.message });
  }
});

// GET "/:userID" - Lấy toàn bộ message giữa user hiện tại và userID
router.get("/:userID", CheckLogin, async function (req, res) {
  try {
    let currentUserId = req.user._id;
    let otherUserId = req.params.userID;

    let messages = await messageSchema
      .find({
        $or: [
          { from: currentUserId, to: otherUserId },
          { from: otherUserId, to: currentUserId },
        ],
      })
      .populate("from", "username email fullName avatarUrl")
      .populate("to", "username email fullName avatarUrl")
      .sort({ createdAt: 1 });

    res.send(messages);
  } catch (error) {
    res.status(500).send({ message: error.message });
  }
});

// POST "/" - Gửi message (text hoặc file)
router.post("/", CheckLogin, upload.single("file"), async function (req, res) {
  try {
    let currentUserId = req.user._id;
    let { to } = req.body;

    if (!to) {
      return res.status(400).send({ message: "Thiếu trường 'to' (userID người nhận)" });
    }

    let messageContent = {};

    // Nếu có file thì type = "file", text = đường dẫn file
    if (req.file) {
      messageContent.type = "file";
      messageContent.text = "/uploads/" + req.file.filename;
    } else {
      // Nếu không có file thì type = "text", text = nội dung text
      if (!req.body.text) {
        return res.status(400).send({ message: "Thiếu nội dung tin nhắn (text hoặc file)" });
      }
      messageContent.type = "text";
      messageContent.text = req.body.text;
    }

    let newMessage = new messageSchema({
      from: currentUserId,
      to: to,
      messageContent: messageContent,
    });

    await newMessage.save();

    let populatedMessage = await messageSchema
      .findById(newMessage._id)
      .populate("from", "username email fullName avatarUrl")
      .populate("to", "username email fullName avatarUrl");

    res.send(populatedMessage);
  } catch (error) {
    res.status(500).send({ message: error.message });
  }
});

module.exports = router;
