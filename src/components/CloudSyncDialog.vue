<template>
  <t-dialog
    v-model:visible="dialogVisible"
    header="云端同步设置"
    width="500px"
    :confirm-btn="{ content: '保存设置', theme: 'primary' }"
    :cancel-btn="{ content: '取消' }"
    @confirm="handleSave"
    @cancel="handleCancel"
  >
    <div class="space-y-6">
      <!-- 同步状态显示 -->
      <div class="bg-gray-50 rounded-lg p-4">
        <div class="flex items-center justify-between">
          <span class="font-medium">同步状态</span>
          <t-tag
            :theme="taskStore.isCloudSyncEnabled ? 'success' : 'default'"
            variant="light"
          >
            {{ taskStore.isCloudSyncEnabled ? '已启用' : '未启用' }}
          </t-tag>
        </div>
        
        <!-- 加载状态 -->
        <div v-if="taskStore.isLoading" class="mt-3 flex items-center text-sm text-blue-600">
          <LoadingIcon class="w-4 h-4 mr-2 animate-spin" />
          正在同步...
        </div>
        
        <!-- 错误信息 -->
        <div v-if="taskStore.cloudSyncError" class="mt-3 text-sm text-red-600">
          {{ taskStore.cloudSyncError }}
        </div>
      </div>

      <!-- 云端同步开关 -->
      <div>
        <div class="flex items-center justify-between mb-3">
          <div>
            <h3 class="font-medium">启用云端同步</h3>
            <p class="text-sm text-gray-500 mt-1">
              启用后您的数据将安全存储在云端，支持多设备实时同步
            </p>
          </div>
          <t-switch
            v-model="cloudSyncEnabled"
            :disabled="taskStore.isLoading"
            @change="handleCloudSyncChange"
          />
        </div>
      </div>

      <!-- 同步码与用户信息 -->
      <div v-if="cloudSyncEnabled">
        <h3 class="font-medium mb-3">同步码</h3>
        <t-input
          v-model="syncKey"
          placeholder="输入同步码（多设备保持一致）"
          :disabled="taskStore.isLoading"
        />
        <p class="text-xs text-gray-500 mt-2">
          在手机和电脑输入相同同步码，即可自动云端同步
        </p>
        <p class="text-xs text-amber-600 mt-1">
          修改同步码会重新绑定并重新同步数据
        </p>
        <p v-if="taskStore.cloudSyncKey" class="text-xs text-indigo-600 mt-1">
          当前同步码：{{ taskStore.cloudSyncKey }}
        </p>

        <h3 class="font-medium mb-3 mt-5">用户昵称</h3>
        <t-input
          v-model="username"
          placeholder="输入您的昵称（可选）"
          :disabled="taskStore.isLoading"
        />
        <p class="text-xs text-gray-500 mt-2">
          昵称仅用于展示，不影响同步关系
        </p>
      </div>

      <!-- 功能特性 -->
      <div class="border-t pt-6">
        <h3 class="font-medium mb-3">云端同步功能</h3>
        <div class="space-y-3">
          <div class="flex items-start">
            <CheckCircle class="w-5 h-5 text-green-500 mr-3 mt-0.5" />
            <div>
              <p class="font-medium">实时同步</p>
              <p class="text-sm text-gray-500">任务添加、更新、删除实时同步到所有设备</p>
            </div>
          </div>
          <div class="flex items-start">
            <CheckCircle class="w-5 h-5 text-green-500 mr-3 mt-0.5" />
            <div>
              <p class="font-medium">多用户协作</p>
              <p class="text-sm text-gray-500">多用户可以查看和协作管理相同的任务</p>
            </div>
          </div>
          <div class="flex items-start">
            <CheckCircle class="w-5 h-5 text-green-500 mr-3 mt-0.5" />
            <div>
              <p class="font-medium">数据备份</p>
              <p class="text-sm text-gray-500">云端数据自动备份，防止本地数据丢失</p>
            </div>
          </div>
          <div class="flex items-start">
            <CheckCircle class="w-5 h-5 text-green-500 mr-3 mt-0.5" />
            <div>
              <p class="font-medium">离线支持</p>
              <p class="text-sm text-gray-500">网络断开时自动切换到本地存储，恢复后自动同步</p>
            </div>
          </div>
        </div>
      </div>

      <!-- 注意事项 -->
      <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <div class="flex items-start">
          <AlertTriangle class="w-5 h-5 text-yellow-600 mr-3 mt-0.5" />
          <div>
            <p class="font-medium text-yellow-800">隐私说明</p>
            <p class="text-sm text-yellow-700 mt-1">
              启用云端同步后，您的任务数据将存储在我们安全的服务器上。
              我们承诺保护您的隐私，数据仅用于同步功能。
            </p>
          </div>
        </div>
      </div>
    </div>
  </t-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useTaskStore } from '@/stores/taskStore'
import { 
  Loader2 as LoadingIcon, 
  User, 
  CheckCircle, 
  AlertTriangle,
  KeyRound
} from 'lucide-vue-next'

interface Props {
  modelValue: boolean
}

interface Emits {
  (e: 'update:modelValue', value: boolean): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const taskStore = useTaskStore()

const dialogVisible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})

const cloudSyncEnabled = ref(taskStore.isCloudSyncEnabled)
const username = ref('')
const syncKey = ref((taskStore.cloudSyncKey || '').trim())

// 监听同步状态变化
watch(() => taskStore.isCloudSyncEnabled, (newValue) => {
  cloudSyncEnabled.value = newValue
})

watch(() => taskStore.cloudSyncKey, (newValue) => {
  if (newValue) {
    syncKey.value = newValue
  }
})

const handleCloudSyncChange = async (enabled: boolean) => {
  if (enabled) {
    try {
      await taskStore.toggleCloudSync(true, syncKey.value, username.value)
    } catch (error) {
      console.error('Failed to enable cloud sync:', error)
      cloudSyncEnabled.value = false
    }
  } else {
    taskStore.toggleCloudSync(false)
  }
}

const handleSave = async () => {
  if (cloudSyncEnabled.value && !taskStore.isCloudSyncEnabled) {
    await handleCloudSyncChange(true)
  } else if (!cloudSyncEnabled.value && taskStore.isCloudSyncEnabled) {
    taskStore.toggleCloudSync(false)
  } else if (cloudSyncEnabled.value && taskStore.isCloudSyncEnabled) {
    const trimmedSyncKey = syncKey.value.trim()
    if (!trimmedSyncKey) {
      syncKey.value = taskStore.cloudSyncKey || ''
    } else if (trimmedSyncKey !== taskStore.cloudSyncKey) {
      await taskStore.initializeCloudSync(trimmedSyncKey, username.value)
    }
  }
  dialogVisible.value = false
}

const handleCancel = () => {
  // 恢复原始状态
  cloudSyncEnabled.value = taskStore.isCloudSyncEnabled
  syncKey.value = taskStore.cloudSyncKey || ''
  dialogVisible.value = false
}
</script>

<style scoped>
.t-dialog__body {
  max-height: 70vh;
  overflow-y: auto;
}
</style>