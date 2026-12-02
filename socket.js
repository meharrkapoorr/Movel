module.exports = models => async (socket, next) => {
    const channel = socket.handshake.query.room;
    const match = typeof channel === 'string' && /^room_([1-9]\d*)$/.exec(channel);
    if (!match) return next(new Error('Room unavailable'));
    try {
        const room = await models.Room.findByPk(Number(match[1]));
        if (!room) return next(new Error('Room unavailable'));
        if (!room.public) {
            const username = socket.request.session?.user?.username;
            const user = username && await models.User.findOne({ where: { username } });
            const member = user && await models.RoomUser.findOne({ where: { room: room.id, userId: user.id } });
            if (!member) return next(new Error('Room unavailable'));
        }
        socket.join(channel);
        return next();
    } catch (error) {
        console.error('Room connection failed:', error.message);
        return next(new Error('Room unavailable'));
    }
};
