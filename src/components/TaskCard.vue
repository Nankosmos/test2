<template>
  <div 
    class="glass-card rounded-3xl p-4 sm:p-5 transition-all duration-300 hover:shadow-2xl hover:shadow-indigo-100 group relative overflow-hidden"
    :class="[task.completed ? 'opacity-75' : '']"
  >
    <!-- 状态装饰条 -->
    <div 
      class="absolute left-0 top-0 bottom-0 w-1.5 transition-all duration-500"
      :class="priorityConfig.bar"
    ></div>

    <div class="flex items-start gap-4">
      <!-- 复选框 -->
      <div 
        @click="$emit('toggle', task)"
        class="mt-1 w-6 h-6 rounded-lg border-2 flex items-center justify-center cursor-pointer transition-all duration-300"
        :class="task.completed ? 'bg-indigo-500 border-indigo-500' : 'border-slate-200 hover:border-indigo-400'"
      >
        <CheckIcon v-if="task.completed" class="w-4 h-4 text-white" />
      </div>

      <!-- 内容区 -->
      <div class="flex-1 min-w-0">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <h3 
              class="text-base sm:text-lg font-bold truncate transition-all"
              :class="task.completed ? 'text-slate-400 line-through' : 'text-slate-800'"
            >
              {{ task.title }}
            </h3>
            <div class="flex flex-wrap items-center gap-2 mt-1.5">
              <t-tag :theme="priorityConfig.theme" variant="light-outline" size="small" class="!rounded-full !px-2.5 font-bold uppercase text-[10px]">
                {{ priorityLabel }}
              </t-tag>
              <span class="flex items-center text-[11px] font-medium text-slate-400">
                <CalendarIcon class="w-3 h-3 mr-1" />
                {{ formattedDate }}
              </span>
              <t-tag v-if="task.category !== 'other'" theme="default" variant="light" size="small" class="!rounded-full !px-2.5 text-[10px]">
                {{ categoryLabel }}
              </t-tag>
            </div>
          </div>

          <!-- 操作按钮 - 桌面端悬浮显示，移动端常驻 -->
          <div class="flex items-center gap-1 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
            <t-button variant="text" shape="square" size="small" @click="$emit('edit', task)">
              <PencilIcon class="w-4 h-4 text-slate-400 hover:text-indigo-500" />
            </t-button>
            <t-dropdown :options="moreOptions" @click="handleMoreClick">
              <t-button variant="text" shape="square" size="small">
                <MoreVerticalIcon class="w-4 h-4 text-slate-400" />
              </t-button>
            </t-dropdown>
          </div>
        </div>

        <!-- 任务描述 -->
        <p 
          v-if="task.description" 
          class="mt-3 text-sm text-slate-500 line-clamp-2 leading-relaxed"
          :class="{ 'opacity-50': task.completed }"
        >
          {{ task.description }}
        </p>

        <!-- 底部进度/状态 -->
        <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
          <div class="flex items-center space-x-4">
            <div v-if="task.reminderTime" class="flex items-center text-[11px] font-bold text-indigo-500 animate-pulse-subtle">
              <BellIcon class="w-3.5 h-3.5 mr-1" />
              {{ formattedReminder }}
            </div>
          </div>
          
          <div class="flex items-center">
             <t-tag 
               v-if="isOverdue" 
               theme="danger" 
               variant="light" 
               size="small" 
               class="!rounded-full font-bold animate-bounce"
             >
               已逾期
             </t-tag>
             <span v-else-if="task.completed" class="text-[11px] font-bold text-emerald-500 flex items-center">
               <CheckCircle2Icon class="w-3.5 h-3.5 mr-1" />
               已完成
             </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { h, computed } from 'vue'
import { Task } from '@/types/task'
import { 
  CheckIcon, CalendarIcon, MoreVerticalIcon, 
  PencilIcon, Trash2Icon, BellIcon,
  CheckCircle2Icon
} from 'lucide-vue-next'

const props = defineProps<{
  task: Task
}>()

const emit = defineEmits(['toggle', 'edit', 'delete', 'reminder'])

const priorityConfig = computed(() => {
  const configs = {
    high: { theme: 'danger' as const, bar: 'bg-rose-500', bg: 'bg-rose-50' },
    medium: { theme: 'warning' as const, bar: 'bg-amber-500', bg: 'bg-amber-50' },
    low: { theme: 'success' as const, bar: 'bg-emerald-500', bg: 'bg-emerald-50' }
  }
  return configs[props.task.priority as keyof typeof configs] || configs.medium
})

const priorityLabel = computed(() => ({ high: '紧急', medium: '普通', low: '低优先级' }[props.task.priority] || '普通'))

const categoryLabel = computed(() => {
  const labels = { work: '工作', personal: '个人', study: '学习', health: '健康', other: '其他' }
  return labels[props.task.category as keyof typeof labels] || '其他'
})

const formattedDate = computed(() => {
  if (!props.task.dueDate) return ''
  const date = new Date(props.task.dueDate)
  return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
})

const formattedReminder = computed(() => {
  if (!props.task.reminderTime) return ''
  const date = new Date(props.task.reminderTime)
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
})

const isOverdue = computed(() => {
  if (props.task.completed || !props.task.dueDate) return false
  return new Date(props.task.dueDate) < new Date()
})

const moreOptions = [
  { content: '设置提醒', value: 'reminder', prefixIcon: () => h(BellIcon, { class: 'w-4 h-4' }) },
  { content: '删除任务', value: 'delete', theme: 'danger', prefixIcon: () => h(Trash2Icon, { class: 'w-4 h-4' }) }
]

const handleMoreClick = (data: any) => {
  if (data.value === 'delete') emit('delete', props.task)
  if (data.value === 'reminder') emit('reminder', props.task)
}
</script>