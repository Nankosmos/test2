<template>
  <div class="min-h-screen selection:bg-indigo-100 selection:text-indigo-900">
    <!-- 顶部导航栏 - 玻璃拟态设计 -->
    <header class="glass-header">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between">
        <div class="flex items-center space-x-3 group cursor-pointer">
          <div class="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-200 group-hover:rotate-6 transition-transform">
            <BellIcon class="w-6 h-6 text-white animate-float" />
          </div>
          <div>
            <h1 class="text-lg sm:text-2xl font-bold text-gradient leading-tight">
              任务提醒
            </h1>
            <p class="hidden sm:block text-[10px] text-slate-400 font-medium tracking-widest uppercase">
              Cloud Sync Edition
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 sm:gap-4">
          <!-- 同步状态指示器 - 响应式设计 -->
          <div 
            @click="showCloudSync = true"
            class="flex items-center space-x-2 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all hover:bg-white/80"
            :class="taskStore.isCloudSyncEnabled ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-slate-100 text-slate-600 border border-slate-200'"
          >
            <CloudIcon :class="['w-3.5 h-3.5', taskStore.isLoading ? 'animate-pulse' : '']" />
            <span class="hidden sm:inline">{{ taskStore.isCloudSyncEnabled ? '云端已同步' : '仅限本地' }}</span>
            <span class="sm:hidden">{{ taskStore.isCloudSyncEnabled ? '已同步' : '本地' }}</span>
          </div>
          
          <t-button variant="text" shape="square" @click="showStats = !showStats" class="!hidden sm:!inline-flex">
            <BarChart3Icon class="w-5 h-5 text-slate-600" />
          </t-button>
          
          <t-button variant="text" shape="square" @click="showSettings = !showSettings">
            <SettingsIcon class="w-5 h-5 text-slate-600" />
          </t-button>
        </div>
      </div>
    </header>

    <!-- 主内容区 -->
    <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      
      <!-- 统计看板 - 响应式网格 -->
      <transition-group 
        name="list" 
        tag="div" 
        v-if="showStats" 
        class="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8 sm:mb-12"
      >
        <div v-for="(card, key) in statCards" :key="key" 
             class="glass-card p-4 sm:p-6 rounded-3xl hover:translate-y-[-4px] transition-all duration-300 group">
          <div class="flex items-center justify-between mb-2 sm:mb-4">
            <div :class="['w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center transition-colors', card.bg]">
              <component :is="card.icon" :class="['w-5 h-5 sm:w-6 sm:h-6', card.color]" />
            </div>
            <div class="text-right">
              <span class="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{{ card.label }}</span>
              <p :class="['text-xl sm:text-3xl font-black tabular-nums', card.textColor || 'text-slate-900']">
                {{ card.value }}
              </p>
            </div>
          </div>
          <div class="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
            <div :class="['h-full transition-all duration-1000', card.barColor]" :style="{ width: card.percent + '%' }"></div>
          </div>
        </div>
      </transition-group>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <!-- 左侧功能区：添加与筛选 (12/12 移动端, 4/12 桌面端) -->
        <aside class="lg:col-span-4 space-y-6 sm:sticky sm:top-28">
          <div class="glass-card p-6 rounded-3xl">
            <div class="flex items-center justify-between mb-6">
              <h2 class="text-xl font-bold text-slate-900 flex items-center">
                <div class="w-1.5 h-6 bg-indigo-500 rounded-full mr-3"></div>
                新任务
              </h2>
              <t-button shape="circle" variant="text" @click="showAddTask = true">
                <PlusIcon class="w-5 h-5" />
              </t-button>
            </div>
            
            <div class="space-y-4">
              <t-input
                v-model="quickTaskTitle"
                placeholder="想要完成什么？"
                @keyup.enter="addQuickTask"
                size="large"
              />
              <div class="grid grid-cols-2 gap-3">
                <t-select v-model="quickTaskPriority" placeholder="优先级">
                  <t-option value="high" label="高优先级" />
                  <t-option value="medium" label="中优先级" />
                  <t-option value="low" label="低优先级" />
                </t-select>
                <t-date-picker v-model="quickTaskDate" placeholder="日期" />
              </div>
              <t-button block theme="primary" size="large" @click="addQuickTask" class="!shadow-indigo-200">
                快速添加
              </t-button>
            </div>
          </div>

          <!-- 智能过滤器 -->
          <div class="glass-card p-6 rounded-3xl">
            <h3 class="text-sm font-bold text-slate-400 uppercase tracking-wider mb-6 flex items-center">
              <FilterIcon class="w-4 h-4 mr-2" />
              智能筛选
            </h3>
            <div class="space-y-4">
              <div class="space-y-2">
                <label class="text-xs font-bold text-slate-500 ml-1">任务状态</label>
                <t-select v-model="filterStatus">
                  <t-option value="" label="显示所有任务" />
                  <t-option value="pending" label="正在进行中" />
                  <t-option value="completed" label="已顺利完成" />
                  <t-option value="overdue" label="已超时任务" />
                </t-select>
              </div>
              <div class="space-y-2">
                <label class="text-xs font-bold text-slate-500 ml-1">紧急程度</label>
                <t-select v-model="filterPriority">
                  <t-option value="" label="所有等级" />
                  <t-option value="high" label="非常紧急" />
                  <t-option value="medium" label="普通事项" />
                  <t-option value="low" label="暂缓执行" />
                </t-select>
              </div>
            </div>
          </div>
        </aside>

        <!-- 右侧列表区 (12/12 移动端, 8/12 桌面端) -->
        <section class="lg:col-span-8 space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
            <div>
              <h2 class="text-2xl font-black text-slate-900">我的清单</h2>
              <p class="text-sm text-slate-400 mt-1">共 {{ filteredTasks.length }} 个任务</p>
            </div>
            <div class="flex items-center gap-2">
              <t-input
                v-model="searchQuery"
                placeholder="搜索关键词..."
                class="!w-full sm:!w-64"
              >
                <template #prefix-icon><SearchIcon class="w-4 h-4 text-slate-400" /></template>
              </t-input>
              <t-button variant="outline" shape="square" @click="sortBy = sortBy === 'date' ? 'priority' : 'date'">
                <ArrowUpDownIcon class="w-4 h-4" />
              </t-button>
            </div>
          </div>

          <!-- 列表容器 -->
          <div class="space-y-4 min-h-[400px]">
            <transition-group name="task-list">
              <div v-if="filteredTasks.length === 0" key="empty" class="glass-card py-20 rounded-3xl text-center">
                <div class="w-24 h-24 bg-indigo-50 rounded-full mx-auto mb-6 flex items-center justify-center animate-float">
                  <InboxIcon class="w-10 h-10 text-indigo-400" />
                </div>
                <h3 class="text-xl font-bold text-slate-800">万事俱备</h3>
                <p class="text-slate-400 mt-2">目前没有任何任务，开始规划你的一天吧</p>
              </div>

              <TaskCard
                v-for="task in sortedTasks"
                :key="task.id"
                :task="task"
                class="animate-slide-in"
                @toggle="toggleTask"
                @edit="editTask"
                @delete="deleteTask"
                @reminder="setReminder"
              />
            </transition-group>
          </div>
        </section>
      </div>
    </main>

    <!-- 弹窗组件 -->
    <TaskDialog v-if="showAddTask || editingTask" :task="editingTask" @save="saveTask" @cancel="closeTaskDialog" />
    <SettingsDialog v-if="showSettings" @close="showSettings = false" />
    <CloudSyncDialog v-model="showCloudSync" />
    
    <!-- 移动端浮动添加按钮 -->
    <button 
      @click="showAddTask = true"
      class="sm:hidden fixed right-6 bottom-6 w-14 h-14 bg-indigo-600 rounded-full shadow-2xl shadow-indigo-400 text-white flex items-center justify-center z-50 active:scale-90 transition-transform"
    >
      <PlusIcon class="w-8 h-8" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { MessagePlugin } from 'tdesign-vue-next'
import {
  BellIcon, BarChart3Icon, SettingsIcon, ListTodoIcon,
  CheckCircleIcon, ClockIcon, AlertCircleIcon, PlusIcon,
  SearchIcon, ArrowUpDownIcon, InboxIcon, CloudIcon, FilterIcon
} from 'lucide-vue-next'
import TaskCard from '@/components/TaskCard.vue'
import TaskDialog from '@/components/TaskDialog.vue'
import SettingsDialog from '@/components/SettingsDialog.vue'
import CloudSyncDialog from '@/components/CloudSyncDialog.vue'
import { useTaskStore } from '@/stores/taskStore'
import { Task } from '@/types/task'

const taskStore = useTaskStore()

// 响应式状态
const showStats = ref(true)
const showSettings = ref(false)
const showCloudSync = ref(false)
const showAddTask = ref(false)
const editingTask = ref<Task | null>(null)
const quickTaskTitle = ref('')
const quickTaskPriority = ref('medium')
const quickTaskDate = ref('')
const filterStatus = ref('')
const filterPriority = ref('')
const filterCategory = ref('')
const searchQuery = ref('')
const sortBy = ref('date')

// 统计看板配置
const statCards = computed(() => [
  { 
    label: '总任务数', value: taskStore.stats.total, icon: ListTodoIcon, 
    bg: 'bg-indigo-50', color: 'text-indigo-600', barColor: 'bg-indigo-500', 
    percent: 100 
  },
  { 
    label: '已完成', value: taskStore.stats.completed, icon: CheckCircleIcon, 
    bg: 'bg-emerald-50', color: 'text-emerald-600', barColor: 'bg-emerald-500', 
    textColor: 'text-emerald-600',
    percent: taskStore.stats.total ? (taskStore.stats.completed / taskStore.stats.total) * 100 : 0 
  },
  { 
    label: '进行中', value: taskStore.stats.pending, icon: ClockIcon, 
    bg: 'bg-amber-50', color: 'text-amber-600', barColor: 'bg-amber-500', 
    textColor: 'text-amber-600',
    percent: taskStore.stats.total ? (taskStore.stats.pending / taskStore.stats.total) * 100 : 0 
  },
  { 
    label: '已逾期', value: taskStore.stats.overdue, icon: AlertCircleIcon, 
    bg: 'bg-rose-50', color: 'text-rose-600', barColor: 'bg-rose-500', 
    textColor: 'text-rose-600',
    percent: taskStore.stats.total ? (taskStore.stats.overdue / taskStore.stats.total) * 100 : 0 
  }
])

const filteredTasks = computed(() => {
  let tasks = [...taskStore.tasks]
  if (filterStatus.value) {
    tasks = tasks.filter(task => {
      if (filterStatus.value === 'overdue') return !task.completed && taskStore.isOverdue(task)
      return task.status === filterStatus.value
    })
  }
  if (filterPriority.value) tasks = tasks.filter(task => task.priority === filterPriority.value)
  if (filterCategory.value) tasks = tasks.filter(task => task.category === filterCategory.value)
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase()
    tasks = tasks.filter(task =>
      task.title.toLowerCase().includes(query) || (task.description?.toLowerCase().includes(query) ?? false)
    )
  }
  return tasks
})

const sortedTasks = computed(() => {
  const tasks = [...filteredTasks.value]
  if (sortBy.value === 'date') {
    return tasks.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
  } else {
    const order = { high: 0, medium: 1, low: 2 }
    return tasks.sort((a, b) => order[a.priority as keyof typeof order] - order[b.priority as keyof typeof order])
  }
})

// 方法
const addQuickTask = async () => {
  if (!quickTaskTitle.value.trim()) return MessagePlugin.warning('任务标题不能为空')
  const task: Task = {
    id: Date.now().toString(),
    title: quickTaskTitle.value,
    description: '',
    priority: quickTaskPriority.value as any,
    category: 'other',
    dueDate: quickTaskDate.value || new Date().toISOString().split('T')[0],
    reminderTime: '',
    completed: false,
    createdAt: new Date().toISOString(),
    status: 'pending'
  }
  const saved = await taskStore.addTask(task)
  if (saved) {
    quickTaskTitle.value = ''
    quickTaskPriority.value = 'medium'
    quickTaskDate.value = ''
    MessagePlugin.success('任务已添加')
  } else {
    MessagePlugin.error('添加失败，请检查云端同步状态')
  }
}

const toggleTask = async (task: Task) => {
  const saved = await taskStore.updateTask({ ...task, completed: !task.completed })
  if (!saved) MessagePlugin.error('同步失败，请稍后重试')
}
const editTask = (task: Task) => { editingTask.value = { ...task }; showAddTask.value = true }
const deleteTask = async (task: Task) => {
  const deleted = await taskStore.deleteTask(task.id)
  if (deleted) {
    MessagePlugin.success('任务已删除')
  } else {
    MessagePlugin.error('删除失败，请检查云端同步状态')
  }
}
const setReminder = (task: Task) => MessagePlugin.info(`已为 "${task.title}" 开启提醒`)
const saveTask = async (task: Task) => {
  const saved = task.id ? await taskStore.updateTask(task) : await taskStore.addTask(task)
  if (saved) {
    MessagePlugin.success('操作成功')
    closeTaskDialog()
  } else {
    MessagePlugin.error('保存失败，请检查云端同步状态')
  }
}
const closeTaskDialog = () => { showAddTask.value = false; editingTask.value = null }

onMounted(() => taskStore.loadTasks())
</script>

<style scoped>
/* 动画 */
.task-list-enter-active, .task-list-leave-active {
  transition: all 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
.task-list-enter-from, .task-list-leave-to {
  opacity: 0;
  transform: translateX(30px);
}
.task-list-move {
  transition: transform 0.5s ease;
}

.list-enter-active, .list-leave-active {
  transition: all 0.5s ease;
}
.list-enter-from, .list-leave-to {
  opacity: 0;
  transform: scale(0.9);
}
</style>