const getDeepWorkWeek = require("../repositories/getDeepWorkWeek");

function labelsById(links, key) {
    const labels = new Map();
    for (const link of links) {
        if (!link.Tag) continue;
        const id = link[key];
        if (!labels.has(id)) labels.set(id, []);
        labels.get(id).push(link.Tag.tag);
    }
    return labels;
}

async function roomData (req, res, models) {

    let roomId = req.query.id;
    let inputDate = req.query.date;
    const username = req.session.user?.username;
    
    const dateRegEx = /^\d{4}-\d{2}-\d{2}$/;
    if(!dateRegEx.test(inputDate)) {
        res.status(400).json({ success: false, message: 'Invalid date format. Expected format: yyyy-mm-dd' });
        return;
    }

    if (isNaN(roomId)) {
        res.json({ success: false, message: "Room ID must be a number." });
        return;
    }
    roomId = parseInt(roomId);

    try {
        const room = await models.Room.findOne({ where: { id: roomId } });
        if (!room) {
            res.json({ success: false, message: "Room not found." });
            return;
        }

        if(!room.public) {
            if(!username) {
                res.json({ success: false, message: "This room is not public." });
                return;
            } else {
                const currentUser = await models.User.findOne({ where: { username: username } });
                if (!currentUser) {
                    res.json({ success: false, message: "User not found." });
                    return;
                }
                const userRoom = await models.RoomUser.findOne({ where: { userId: currentUser.id, room: roomId } });
                if (!userRoom) {
                    res.json({ success: false, message: "User does not belong to this room." });
                    return;
                }
            }
        }

        
        // this is the data to be sent back and the structure:
        /* let data = {
            users: {
                [id]: {
                    userInfo: {},
                    deepWorkTracker: {},
                    currentStreak: {days, startDate},
                    streakHighScore: {days,startDate,endDate},
                    goals: {
                        [id]: {
                            title,
                            description,
                            startDate,
                            endDate,
                            goalStatus,
                            tasks: [{
                                title,
                                description,
                                dateCreated,
                                dateCompleted,
                                tags: [
                                    //just strings
                                ]
                            }]
                        }
                    },
                    journal: {
                        [id]: {
                            date,
                            entry,
                            tags: [
                                //just string
                            ] 
                        }
                    },
                },
            },
            joinRequests: [
                // usernames
            ]
        }
        */

        let data = {};
        data.users = {};
        
        const roomUsers = await models.RoomUser.findAll({ where: { room: roomId } });
        const joinRequests = await models.RoomRequest.findAll({ where: { room: roomId } });

        for (let user of roomUsers) {

            let userid = user.get("userId");
            const userInfo = await models.User.findByPk(userid, {
                attributes: ['id', 'firstName', 'lastName', 'username', 'color', 'dateCreated', 'tier']
            });
            if (!userInfo) continue;
            
            let deepWorkTracker = await getDeepWorkWeek(userid, roomId, inputDate, models.DeepWorkHourTracker);

            let currentStreak = await models.StreakTracker.findOne({ where: { userId: userid, room: roomId } });
            let streakHighScore = await models.StreakHighscore.findOne({ where: { userId: userid, room: roomId } });
            let goals = await models.Goal.findAll({ 
                where: { userId: userid, room: roomId },
                order: [['order', 'ASC']]
            });
            let journal = await models.Journal.findAll({ where: { userId: userid, room: roomId } });

            if(currentStreak) { 
                delete currentStreak.dataValues.room;
                delete currentStreak.dataValues.userId;
            }
            if(streakHighScore) {
                delete streakHighScore.dataValues.userId;
                delete streakHighScore.dataValues.room;
            }

            const tasks = await models.Task.findAll({
                where: { goalId: goals.map(goal => goal.id) },
                order: [['order', 'ASC']],
                raw: true
            });
            const [taskTags, journalTags] = await Promise.all([
                models.TaskTag.findAll({
                    where: { taskId: tasks.map(task => task.id) },
                    include: [{ model: models.Tag, as: 'Tag', attributes: ['tag'] }]
                }),
                models.JournalTag.findAll({
                    where: { journalEntry: journal.map(entry => entry.id) },
                    include: [{ model: models.Tag, as: 'Tag', attributes: ['tag'] }]
                })
            ]);
            const taskLabels = labelsById(taskTags, 'taskId');
            const journalLabels = labelsById(journalTags, 'journalEntry');
            const tasksByGoal = new Map();
            for (const { goalId, id, title, description, dateCreated, dateCompleted, order } of tasks) {
                if (!tasksByGoal.has(goalId)) tasksByGoal.set(goalId, []);
                tasksByGoal.get(goalId).push({
                    id, title, description, dateCreated, dateCompleted, order, tags: taskLabels.get(id) || []
                });
            }
            const goalsData = Object.fromEntries(goals.map(goal => [goal.id, {
                id: goal.id,
                title: goal.title,
                description: goal.description,
                startDate: goal.startDate,
                endDate: goal.endDate,
                goalStatus: goal.status,
                order: goal.order,
                archived: goal.archived,
                tasks: tasksByGoal.get(goal.id) || []
            }]));
            const journalData = Object.fromEntries(journal.map(entry => [entry.id, {
                date: entry.date,
                entry: entry.entry,
                tags: journalLabels.get(entry.id) || []
            }]));

            data.users[userid] = {
                userInfo: userInfo,
                deepWorkTracker: deepWorkTracker,
                currentStreak: currentStreak,
                streakHighScore: streakHighScore,
                goals: goalsData,
                journal: journalData
            };
        }

        data.joinRequests = await Promise.all(joinRequests.map(async (request) => {
            let user = await models.User.findOne({ where: { id: request.userId } });
            delete user.dataValues.password;
            return user.username;
        }));

        data.id = roomId;
        data.name = room.name;
        data.public = room.public ? true : false;

        res.json({success:true, data});

    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: "An error occurred." });
    }

}

module.exports = roomData;