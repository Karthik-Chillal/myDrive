import pLimit from 'p-limit';

// Share the three slots across file selections and retries in this tab.
export const limitUpload = pLimit(3);
