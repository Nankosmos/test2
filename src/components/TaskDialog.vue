<template>
  <t-dialog
    v-model:visible="visible"
    :header="task?.id ? '编辑任务' : '创建新任务'"
    :width="isMobile ? '95%' : '600px'"
    :confirm-btn="{ content: '保存任务', theme: 'primary', block: isMobile }"
    :cancel-btn="isMobile ? null : { content: '取消' }"
    @confirm="handleSave"
    @cancel="handleCancel"
    class="task-dialog"
  >
    <div class="space-y-6 py-2">
      <!-- 任务标题 -->
      <div class="space-y-2">
        <label class="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">任务名称</label>
        <t-input
          v-model="formData.title"
          placeholder="例如：准备周一的会议报告"
          size="large"
          autofocus
          class="!rounded-2xl"
        >
          <template #prefix-icon><PencilIcon class="w-4 h-4 text-slate-400" /></template>
        </t-input>
      </div>

      <!-- 任务描述 -->
      <div class="space-y-2">
        <label class="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">详细描述 (可选)</label>
        <t-textarea
          v-model="formData.description"
          placeholder="添加更多细节说明..."
          :autosize="{ minRows: 3, maxRows: 6 }"
          class="!rounded-2xl"
        />
      </div>

      <!-- 配置项网格 -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
      <div class="space-y-2">
        <label class="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">紧急程度</label>
        <t-select v-model="formData.priority" size="large">
          <t-option value="high" label="非常紧急 🔥" />
          <t-option value="medium" label="普通事项 📅" />
          <t-option value="low" label="暂缓执行 ☕" />
        </t-select>
      </div>

      <div class="space-y-2">
        <label class="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">任务分类</label>
        <t-select v-model="formData.category" size="large">
          <t-option value="work" label="工作任务" />
          <t-option value="personal" label="个人生活" />
          <t-option value="study" label="学习提升" />
          <t-option value="health" label="健康管理" />
          <t-option value="other" label="其他分类" />
        </t-select>
      </div>

        <div class="space-y-2">
          <label class="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">截止日期</label>
          <t-date-picker v-model="formData.dueDate" size="large" class="w-full" />
        </div>

        <div class="space-y-2">
          <label class="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">提醒时间 (可选)</label>
          <t-time-picker v-model="formData.reminderTime" size="large" format="HH:mm" class="w-full" />
        </div>
      </div>
    </div>
  </t-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { Task } from '@/types/task'
import { PencilIcon, AlertCircleIcon, TagIcon } from 'lucide-vue-next'
import { MessagePlugin } from 'tdesign-vue-next'

const props = defineProps<{
  task?: Task | null
}>()

const emit = defineEmits(['save', 'cancel'])

const visible = ref(true)
const isMobile = computed(() => window.innerWidth < 640)

const formData = reactive({
  title: '',
  description: '',
  priority: 'medium',
  category: 'other',
  dueDate: new Date().toISOString().split('T')[0],
  reminderTime: '',
  completed: false
})

onMounted(() => {
  if (props.task) {
    Object.assign(formData, props.task)
    // 将ISO格式的reminderTime转换为HH:mm格式
    if (props.task.reminderTime) {
      const date = new Date(props.task.reminderTime)
      const hours = date.getHours().toString().padStart(2, '0')
      const minutes = date.getMinutes().toString().padStart(2, '0')
      formData.reminderTime = `${hours}:${minutes}`
    }
  }
})

const handleSave = () => {
  if (!formData.title.trim()) {
    MessagePlugin.warning('任务标题是必填项')
    return
  }

  // 将HH:mm格式的reminderTime转换回ISO格式
  let reminderTime = formData.reminderTime
  if (reminderTime && reminderTime.includes(':')) {
    const [hours, minutes] = reminderTime.split(':')
    const date = formData.dueDate ? new Date(formData.dueDate) : new Date()
    date.setHours(parseInt(hours), parseInt(minutes), 0, 0)
    reminderTime = date.toISOString()
  }

  emit('save', { ...props.task, ...formData, reminderTime })
}

const handleCancel = () => {
  emit('cancel')
}
</script>

<style>
.task-dialog .t-dialog__body {
  @apply !px-6 !pb-8;
}
.task-dialog .t-dialog__header {
  @apply !text-2xl !font-black !text-slate-900 !pt-8 !px-6 !border-none;
}
.task-dialog .t-dialog__footer {
  @apply !px-6 !pb-8 !border-none;
}
</style>