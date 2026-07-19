import { Inbox } from 'lucide-react';
import { motion } from 'framer-motion';

export default function EmptyState({ 
  icon: Icon = Inbox, 
  title = "No data available", 
  message = "There is currently no data to display for this view. Please try adjusting your filters or uploading a new dataset." 
}) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center h-full min-h-[300px]">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="bg-slate-800/50 p-6 rounded-full mb-6 text-slate-500"
      >
        <Icon size={48} strokeWidth={1.5} />
      </motion.div>
      <motion.h3 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="text-xl font-semibold text-slate-200 mb-2"
      >
        {title}
      </motion.h3>
      <motion.p 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
        className="text-slate-400 max-w-md mx-auto"
      >
        {message}
      </motion.p>
    </div>
  );
}
