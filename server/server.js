import express from 'express'
import http from 'http'
import cors from 'cors'
import { Server } from 'socket.io'
import { MongoClient } from 'mongodb'
import crypto from 'crypto'

const PORT = Number(process.env.PORT || 3000)
const MONGO_URL = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017'
const DB_NAME = process.env.DB_NAME || 'taskapp'

const app = express()
app.use(cors())
app.use(express.json())

const server = http.createServer(app)
const io = new Server(server, { cors: { origin: '*' } })

let tasksCollection
let usersCollection

const normalizeSyncKey = (value) => (value || '').trim()
const createSyncKey = () => crypto.randomUUID().slice(0, 8)

const connectMongo = async () => {
  const client = new MongoClient(MONGO_URL)
  await client.connect()
  const db = client.db(DB_NAME)
  tasksCollection = db.collection('tasks')
  usersCollection = db.collection('users')
  await tasksCollection.createIndex({ userId: 1, taskId: 1 }, { unique: true })
  await usersCollection.createIndex({ syncKey: 1 }, { unique: true })
  await usersCollection.createIndex({ tokens: 1 })
}

const requireAuth = async (req, res, next) => {
  try {
    const auth = req.headers.authorization || ''
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
    if (!token) {
      res.status(401).json({ success: false, error: 'Unauthorized' })
      return
    }

    const user = await usersCollection.findOne({ tokens: token })
    if (!user) {
      res.status(401).json({ success: false, error: 'Unauthorized' })
      return
    }

    req.userId = user.userId
    req.syncKey = user.syncKey
    next()
  } catch (error) {
    res.status(500).json({ success: false, error: 'Auth failed' })
  }
}

const toClientTask = (doc) => ({
  taskId: doc.taskId,
  title: doc.title,
  description: doc.description || '',
  priority: doc.priority || 'medium',
  category: doc.category || 'other',
  dueDate: doc.dueDate || null,
  reminderTime: doc.reminderTime || null,
  completed: Boolean(doc.completed),
  createdAt: doc.createdAt || new Date().toISOString(),
  status: doc.status || (doc.completed ? 'completed' : 'pending')
})

app.get('/health', (_req, res) => res.json({ ok: true }))

app.post('/api/auth/generate-id', async (req, res) => {
  try {
    const syncKeyInput = normalizeSyncKey(req.body?.syncKey)
    const syncKey = syncKeyInput || createSyncKey()
    const username = req.body?.username || 'Anonymous User'

    let user = await usersCollection.findOne({ syncKey })
    if (!user) {
      user = {
        syncKey,
        userId: `sync_${syncKey}`,
        username,
        tokens: []
      }
      await usersCollection.insertOne(user)
    }

    const token = `token_${crypto.randomUUID()}`
    await usersCollection.updateOne(
      { syncKey },
      { $addToSet: { tokens: token }, $set: { username } }
    )

    res.json({ success: true, data: { userId: user.userId, token, syncKey } })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to initialize user' })
  }
})

app.get('/api/tasks', requireAuth, async (req, res) => {
  try {
    const docs = await tasksCollection.find({ userId: req.userId }).sort({ createdAt: -1 }).toArray()
    res.json({ success: true, data: docs.map(toClientTask) })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch tasks' })
  }
})

app.post('/api/tasks', requireAuth, async (req, res) => {
  try {
    const payload = {
      taskId: crypto.randomUUID(),
      userId: req.userId,
      title: req.body.title,
      description: req.body.description || '',
      priority: req.body.priority || 'medium',
      category: req.body.category || 'other',
      dueDate: req.body.dueDate || null,
      reminderTime: req.body.reminderTime || null,
      completed: Boolean(req.body.completed),
      createdAt: new Date().toISOString(),
      status: req.body.status || (req.body.completed ? 'completed' : 'pending')
    }
    await tasksCollection.insertOne(payload)
    const data = toClientTask(payload)
    io.emit('task_created', { userId: req.userId, data })
    res.status(201).json({ success: true, data })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to create task' })
  }
})

app.put('/api/tasks/:id', requireAuth, async (req, res) => {
  try {
    const updates = {
      title: req.body.title,
      description: req.body.description,
      priority: req.body.priority,
      category: req.body.category,
      dueDate: req.body.dueDate,
      reminderTime: req.body.reminderTime,
      completed: req.body.completed,
      status: req.body.status
    }
    await tasksCollection.updateOne(
      { userId: req.userId, taskId: req.params.id },
      { $set: updates }
    )
    const doc = await tasksCollection.findOne({ userId: req.userId, taskId: req.params.id })
    if (!doc) {
      res.status(404).json({ success: false, error: 'Task not found' })
      return
    }
    const data = toClientTask(doc)
    io.emit('task_updated', { userId: req.userId, data })
    res.json({ success: true, data })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to update task' })
  }
})

app.delete('/api/tasks/:id', requireAuth, async (req, res) => {
  try {
    const result = await tasksCollection.deleteOne({ userId: req.userId, taskId: req.params.id })
    if (!result.deletedCount) {
      res.status(404).json({ success: false, error: 'Task not found' })
      return
    }
    io.emit('task_deleted', { userId: req.userId, taskId: req.params.id })
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to delete task' })
  }
})

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token || ''
    if (!token) return next(new Error('Unauthorized'))
    const user = await usersCollection.findOne({ tokens: token })
    if (!user) return next(new Error('Unauthorized'))
    socket.data.userId = user.userId
    next()
  } catch (error) {
    next(new Error('Unauthorized'))
  }
})

io.on('connection', (socket) => {
  console.log('Socket connected:', socket.id)
})

connectMongo()
  .then(() => {
    server.listen(PORT, () => console.log(`API listening on ${PORT}`))
  })
  .catch((error) => {
    console.error('Failed to start API:', error)
    process.exit(1)
  })
