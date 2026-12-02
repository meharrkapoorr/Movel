const getUserFromUsername = require('../repositories/getUserFromUsername');

const createRoom = async (req, res, models) => {

    if (!req.session.user) {
        return res.status(401).json({ success: false, message: 'User not logged in.' });
    }

    const roomName = typeof req.body.roomName === "string" ? req.body.roomName.trim() : "";
    if (!roomName || roomName.length > 50) {
        return res.status(400).json({ success: false, message: 'Room name is required.' });
    }

    try {
        let user;
        user = await getUserFromUsername(models, req.session.user.username);

        if (!user) {
            return res.status(401).json({ success: false, message: 'User not logged in.' });
        }
        const newRoom = await models.Room.sequelize.transaction(async transaction => {
            await models.User.findByPk(user.id, { transaction, lock: transaction.LOCK.UPDATE });
            const roomCount = await models.RoomUser.count({ where: { userId: user.id }, transaction });
            if (roomCount >= 5) return null;
            const room = await models.Room.create({ name: roomName }, { transaction });
            await models.RoomUser.create({ room: room.id, userId: user.id }, { transaction });
            return room;
        });
        if (!newRoom) {
            return res.status(400).json({ success: false, message: 'You are already in the max number of rooms.' });
        }
        const roomId = newRoom.id;

        return res.json({success:true, roomId});

    } catch (err) {
        console.error(err);
        return res.status(500).json({ success: false, message: 'Error retrieving data.' });
    }

}
module.exports = createRoom;