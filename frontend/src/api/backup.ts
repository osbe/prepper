import client from './client'

export interface Backup {
  /** Missing if no backup job has ever told of one */
  finishedAt?: string | null
  isLate: boolean
}

export const getBackup = () => client.get<Backup>('/backup').then((r) => r.data)
