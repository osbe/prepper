export const inputClass =
  'mt-1 w-full bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-base text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:border-green-500 transition-colors'

export const labelClass = 'block text-sm text-gray-500 dark:text-gray-400'

export const errorClass =
  'text-red-600 dark:text-red-400 text-sm bg-red-50 dark:bg-red-900/30 border border-red-300 dark:border-red-800 rounded-lg px-3 py-2'

export const submitClass =
  'w-full bg-green-700 hover:bg-green-800 active:bg-green-900 disabled:opacity-50 text-white font-medium py-4 rounded-xl transition-colors text-lg'

export const secondaryClass =
  'w-full py-3 rounded-xl bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-900 dark:text-white font-medium transition-colors'

export const chipClass = (isOn: boolean) =>
  `min-h-11 px-4 rounded-full text-sm font-medium transition-colors disabled:opacity-50 ${
    isOn
      ? 'bg-green-700 text-white'
      : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600'
  }`

/** Like a chip, for grids of equally wide choices */
export const cellClass = (isOn: boolean) =>
  `min-h-11 rounded-lg text-sm font-medium transition-colors ${
    isOn
      ? 'bg-green-700 text-white'
      : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600'
  }`

export const stepClass =
  'w-12 h-12 shrink-0 rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-40 text-gray-900 dark:text-white text-2xl'
