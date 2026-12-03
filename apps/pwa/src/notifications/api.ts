import { createConfiguredAdminNotificationApi } from '@superapp/api-client'

export const notificationApi = createConfiguredAdminNotificationApi(
  import.meta.env.VITE_PLANET_API_URL,
)
