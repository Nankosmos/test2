<template>
  <t-dialog
    v-model:visible="visible"
    header="设置"
    width="500px"
    :confirm-btn="{ content: '保存', theme: 'primary' }"
    :cancel-btn="{ content: '取消' }"
    @confirm="handleSave"
    @cancel="handleCancel"
  >
    <div class="p-4">
      <t-tabs v-model="activeTab" placement="top">
        <!-- 通知设置 -->
        <t-tab-panel value="notification" label="通知设置">
          <div class="space-y-4">
            <t-form-item label="浏览器通知">
              <div class="flex items-center justify-between">
                <span class="text-sm text-gray-600">允许浏览器发送桌面通知</span>
                <t-switch v-model="settings.enableNotifications" />
              </div>
            </t-form-item>

            <t-form-item label="提醒时间">
              <div class="flex items-center justify-between">
                <span class="text-sm text-gray-600">默认提醒时间</span>
                <t-select v-model="settings.defaultReminderTime" class="w-32">
                  <t-option value="15" label="15分钟前" />
                  <t-option value="30" label="30分钟前" />
                  <t-option value="60" label="1小时前" />
                  <t-option value="1440" label="1天前" />
                </t-select>
              </div>
            </t-form-item>

            <t-form-item label="声音提醒">
              <div class="flex items-center justify-between">
                <span class="text-sm text-gray-600">播放提醒声音</span>
                <t-switch v-model="settings.enableSound" />
              </div>
            </t-form-item>
          </div>
        </t-tab-panel>

        <!-- 界面设置 -->
        <t-tab-panel value="appearance" label="界面设置">
          <div class="space-y-4">
            <t-form-item label="主题颜色">
              <div class="grid grid-cols-3 gap-2">
                <div 
                  v-for="theme in themes"
                  :key="theme.name"
                  class="flex items-center p-2 border rounded cursor-pointer hover:bg-gray-50"
                  :class="{ 'border-blue-500 bg-blue-50': settings.theme === theme.value }"
                  @click="settings.theme = theme.value"
                >
                  <div class="w-4 h-4 rounded-full mr-2" :style="{ backgroundColor: theme.primary }"></div>
                  <span class="text-sm">{{ theme.name }}</span>
                </div>
              </div>
            </t-form-item>

            <t-form-item label="任务排序">
              <div class="flex items-center justify-between">
                <span class="text-sm text-gray-600">默认排序方式</span>
                <t-select v-model="settings.defaultSort" class="w-32">
                  <t-option value="date" label="按日期" />
                  <t-option value="priority" label="按优先级" />
                  <t-option value="created" label="按创建时间" />
                </t-select>
              </div>
            </t-form-item>

            <t-form-item label="紧凑模式">
              <div class="flex items-center justify-between">
                <span class="text-sm text-gray-600">使用紧凑的列表布局</span>
                <t-switch v-model="settings.compactMode" />
              </div>
            </t-form-item>
          </div>
        </t-tab-panel>

        <!-- 数据管理 -->
        <t-tab-panel value="data" label="数据管理">
          <div class="space-y-4">
            <t-form-item label="数据统计">
              <div class="bg-gray-50 p-4 rounded">
                <div class="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span class="text-gray-600">总任务数：</span>
                    <span class="font-medium">{{ stats.total }}</span>
                  </div>
                  <div>
                    <span class="text-gray-600">已完成：</span>
                    <span class="font-medium text-green-600">{{ stats.completed }}</span>
                  </div>
                  <div>
                    <span class="text-gray-600">进行中：</span>
                    <span class="font-medium text-blue-600">{{ stats.pending }}</span>
                  </div>
                  <div>
                    <span class="text-gray-600">已过期：</span>
                    <span class="font-medium text-red-600">{{ stats.overdue }}</span>
                  </div>
                </div>
              </div>
            </t-form-item>

            <t-form-item label="导出数据">
              <t-button @click="exportData" variant="outline" block>
                <DownloadIcon class="w-4 h-4 mr-2" />
                导出任务数据
              </t-button>
            </t-form-item>

            <t-form-item label="导入数据">
              <t-button @click="importData" variant="outline" block>
                <UploadIcon class="w-4 h-4 mr-2" />
                导入任务数据
              </t-button>
            </t-form-item>

            <t-form-item label="清空数据" class="text-red-600">
              <t-button @click="clearAllData" theme="danger" variant="outline" block>
                <TrashIcon class="w-4 h-4 mr-2" />
                清空所有数据
              </t-button>
            </t-form-item>
          </div>
        </t-tab-panel>

        <!-- 关于 -->
        <t-tab-panel value="about" label="关于">
          <div class="text-center space-y-4">
            <div class="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl mx-auto mb-4 flex items-center justify-center">
              <BellIcon class="w-12 h-12 text-white" />
            </div>
            <h3 class="text-xl font-bold">重要事务提醒</h3>
            <p class="text-gray-600">版本 1.0.0</p>
            <p class="text-sm text-gray-500">
              一个简洁高效的任务管理和提醒工具，帮助您更好地管理重要事务。
            </p>
            <div class="pt-4 border-t">
              <p class="text-xs text-gray-400">
                使用 Vue 3 + TDesign + Tailwind CSS 构建
              </p>
            </div>
          </div>
        </t-tab-panel>
      </t-tabs>
    </div>
  </t-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { MessagePlugin, DialogPlugin } from 'tdesign-vue-next'
import { 
  BellIcon, 
  DownloadIcon, 
  UploadIcon, 
  TrashIcon 
} from 'lucide-vue-next'
import { useTaskStore } from '@/stores/taskStore'

interface Emits {
  (e: 'close'): void
}

const emit = defineEmits<Emits>()

const taskStore = useTaskStore()

// 响应式数据
const visible = ref(true)
const activeTab = ref('notification')

// 主题选项
const themes = [
  { name: '蓝白', value: 'blue', primary: '#3b82f6' },
  { name: '紫白', value: 'purple', primary: '#8b5cf6' },
  { name: '绿白', value: 'green', primary: '#10b981' }
]

// 设置数据
const settings = reactive({
  enableNotifications: false,
  defaultReminderTime: '30',
  enableSound: true,
  theme: 'blue',
  defaultSort: 'date',
  compactMode: false
})

// 计算属性
const stats = computed(() => taskStore.stats)

// 方法
const loadSettings = () => {
  const stored = localStorage.getItem('appSettings')
  if (stored) {
    try {
      Object.assign(settings, JSON.parse(stored))
    } catch (error) {
      console.error('Failed to parse settings from localStorage:', error)
    }
  }
}

const saveSettings = () => {
  localStorage.setItem('appSettings', JSON.stringify(settings))
}

const handleSave = () => {
  saveSettings()
  MessagePlugin.success('设置已保存')
  emit('close')
}

const handleCancel = () => {
  emit('close')
}

const exportData = () => {
  const data = {
    tasks: taskStore.tasks,
    reminders: taskStore.reminders,
    settings: settings,
    exportDate: new Date().toISOString()
  }
  
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `task-backup-${new Date().toISOString().split('T')[0]}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
  
  MessagePlugin.success('数据导出成功')
}

const importData = () => {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  
  input.onchange = (e) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string)
        
        if (data.tasks) {
          taskStore.tasks = data.tasks
          taskStore.saveTasks()
        }
        
        if (data.reminders) {
          taskStore.reminders = data.reminders
          taskStore.saveReminders()
        }
        
        if (data.settings) {
          Object.assign(settings, data.settings)
          saveSettings()
        }
        
        MessagePlugin.success('数据导入成功')
      } catch (error) {
        MessagePlugin.error('数据导入失败，请检查文件格式')
      }
    }
    
    reader.readAsText(file)
  }
  
  input.click()
}

const clearAllData = () => {
  const dialog = DialogPlugin.confirm({
    header: '确认清空数据',
    body: '此操作将清空所有任务和提醒数据，且无法恢复。确定要继续吗？',
    confirmBtn: {
      content: '确定清空',
      theme: 'danger'
    },
    cancelBtn: {
      content: '取消'
    },
    onConfirm: () => {
      taskStore.tasks = []
      taskStore.reminders = []
      taskStore.saveTasks()
      taskStore.saveReminders()
      MessagePlugin.success('所有数据已清空')
      dialog.destroy()
    }
  })
}

// 生命周期
onMounted(() => {
  loadSettings()
})
</script>