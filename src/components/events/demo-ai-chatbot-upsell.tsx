'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bot, ListTree, Lock, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { switchLocalDemoPlan } from '@/lib/supabase/local-demo-client';
import { cn } from '@/lib/utils';

interface DemoAiChatbotUpsellProps {
  variant: 'draft' | 'financial';
}

export function DemoAiChatbotUpsell({ variant }: DemoAiChatbotUpsellProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const isDraft = variant === 'draft';
  const label = isDraft ? 'Asistente Borradores IA' : 'Asesor CFO IA';

  return createPortal(
    <div className="fixed bottom-6 right-6 z-40">
      <Button
        type="button"
        onClick={() => switchLocalDemoPlan('growth')}
        aria-label={`${label} bloqueado en Plan Semilla. Probar en Crecimiento Inteligente IA`}
        title="Plan Semilla ($0): haga clic para activar Crecimiento Inteligente IA en la Demo y probar este chatbot"
        className={cn(
          'h-12 px-4 rounded-full shadow-xl transition-all duration-300 hover:scale-[1.03] tactile-press gap-2 border',
          'bg-[#0F172A] hover:bg-[#1E293B] text-[#EDE0C8] border-[#D8C39E]/45'
        )}
      >
        <Lock className="h-3.5 w-3.5 text-[#D8C39E] shrink-0" />
        {isDraft ? (
          <ListTree className="h-4 w-4 text-violet-300 shrink-0" />
        ) : (
          <Bot className="h-4 w-4 text-[#D8C39E] shrink-0" />
        )}
        <span className="text-xs font-semibold whitespace-nowrap">{label}</span>
        <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#D8C39E]/15 px-2 py-0.5 text-[10px] font-semibold text-[#EDE0C8] border border-[#D8C39E]/30">
          <Sparkles className="h-2.5 w-2.5" />
          Probar en Crecimiento IA
        </span>
      </Button>
    </div>,
    document.body
  );
}
