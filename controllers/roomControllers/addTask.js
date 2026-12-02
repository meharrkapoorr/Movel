const workDateOffset = require("../../repositories/workDate");
const getUserFromUsername = require("../../repositories/getUserFromUsername");

async function addTask(req, res, models, io) {

    const username = req.session.user?.username;
    let { room, goal, task, date, tags} = req.body;

    if(!username) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
    }
    if(!room || !goal || !task || !date || !tags) {
        res.status(500).json({ success: false, message: 'Invalid format' });
        return;
    }

    // Validate date format
    const dateRegEx = /^\d{4}-\d{2}-\d{2}$/;
    if(!dateRegEx.test(date)) {
        res.status(400).json({ success: false, message: 'Invalid date format. Expected format: yyyy-mm-dd' });
        return;
    }

    const dateOffset = workDateOffset(date);
    if (!Number.isFinite(dateOffset) || Math.abs(dateOffset) > 1) {
        res.status(400).json({ 
            success: false, 
            message: 'Invalid date. Date should be no more than 1 day ahead or behind the current date.' });
        return;
    }
    
    // Validate tags is a list of strings of at least length 1 and max 50
    if(!Array.isArray(tags) || tags.some(tag => typeof tag !== 'string' || tag.length < 1 || tag.length > 50)) {
        res.status(400).json({ success: false, message: 'Invalid tags. Each tag should be a string of at least 1 character and at most 50 characters.' });
        return;
    }

    let filteredTags = [];
    for(let tag of tags) {
        if(filteredTags.indexOf(tag) === -1 && filteredTags.length < 50) {
            filteredTags.push(tag);
        }
    }

    tags = filteredTags;

    if(typeof task !== 'string' || task.length < 1 || task.length > 100) {
        res.status(400).json({ success: false, message: 'Invalid task. Task should be a string of at least 1 character and at most 100 characters.' });
        return;
    }

    try {

        const user = await getUserFromUsername(models, username);
        if (!user) return res.status(401).json({ success: false, message: "Unauthorized" });
        const roomExists = await models.Room.findOne({ where: { id: room } });
        const userInRoom = await models.RoomUser.findOne({ where: { userId: user.id, room } });

        if (!roomExists) {
            res.status(404).json({ success: false, message: 'Room not found' });
            return;
        }
        if (!userInRoom) {
            res.status(403).json({ success: false, message: 'User not in room' });
            return;
        }
        const newTask = await models.Task.sequelize.transaction(async transaction => {
            await models.User.findByPk(user.id, { transaction, lock: transaction.LOCK.UPDATE });
            const parent = await models.Goal.findOne({
                where: { id: goal, userId: user.id, room },
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!parent) return null;
            const lastOrder = await models.Task.max('order', { where: { goalId: goal }, transaction });
            const item = await models.Task.create({
                goalId: goal,
                userId: user.id,
                title: task,
                description: task,
                dateCreated: date,
                order: (lastOrder || 0) + 1
            }, { transaction });

            for (const tag of tags) {
                const [label] = await models.Tag.findOrCreate({
                    where: { tag, room, userId: user.id },
                    transaction
                });
                await models.TaskTag.create({ taskId: item.id, tag: label.id }, { transaction });
            }
            await parent.update({ endDate: null }, { transaction });
            return item;
        });
        if (!newTask) {
            return res.status(403).json({ success: false, message: 'Goal does not belong to user in this room' });
        }

        res.status(200).json({ success: true, message: 'Task created successfully' });

        const socketRoom = `room_${room}`;
        io.to(socketRoom).emit('newTask', {
            goal,
            user: user.id,
            newTask,
            tags
        });

    } catch(err) {
        console.log(err);
        res.status(500).json({ success: false, message: 'Server error' });
        return;
    }

}
module.exports = addTask;