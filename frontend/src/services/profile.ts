import api from './api'

export interface UserProfile {
  id: number
  user_id: number
  profile_json: Record<string, any> | null
  profile_summary: string | null
  version: number
  updated_at: string
}

export interface ProfileSummaryResponse {
  user_id: number
  profile_summary: string | null
}

export interface UpdateMemoryResponse {
  message: string
  updated: boolean
  processed_conversations?: number
  profile?: {
    profile_json: Record<string, any>
    profile_summary: string
    version: number
  }
}

export const profileApi = {
  /** 获取当前用户的画像（需要JWT） */
  getProfile() {
    return api.get<UserProfile>('/profile/')
  },

  /** 获取当前用户的画像摘要（需要JWT） */
  getProfileSummary() {
    return api.get<ProfileSummaryResponse>('/profile/summary')
  },

  /** 创建或更新用户画像（需要JWT） */
  updateProfile(profileJson: Record<string, any>) {
    return api.put<UserProfile>('/profile/', { profile_json: profileJson })
  },

  /** 删除用户画像中的部分字段值（清空为null，需要JWT） */
  deleteProfileFields(fields: string[]) {
    return api.delete<UserProfile>('/profile/fields', { data: { fields } })
  },

  /** 更新用户记忆：处理旧聊天记录并更新用户画像（需要JWT） */
  updateUserMemory() {
    return api.post<UpdateMemoryResponse>('/profile/update-memory')
  },
}
