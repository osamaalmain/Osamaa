import React, { useState, useEffect } from 'react';
import { Mic, MicOff, Plus, Users, TrendingUp, Sword, Volume2, CheckCircle, XCircle, Download, Share2, BarChart3, PieChart, FileText, Bell, Settings, Sparkles, Zap, Crown } from 'lucide-react';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { Badge } from './components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Progress } from './components/ui/progress';
import { Switch } from './components/ui/switch';
import { Alert, AlertDescription } from './components/ui/alert';
import './App.css';

const API_BASE = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';

// Enhanced voice patterns for Yemeni dialect
const YEMENI_PATTERNS = [
  { pattern: /سجل على (\w+) (\d+) (.+)/, type: 'عليه' },
  { pattern: /(\w+) عليه (\d+) (.+)/, type: 'عليه' },
  { pattern: /دين لـ?(\w+) (\d+) (.+)/, type: 'له' },
  { pattern: /(\w+) له (\d+) (.+)/, type: 'له' },
  { pattern: /اعتمد (\w+) (\d+) (.+)/, type: 'له' },
];

function App() {
  const [debtors, setDebtors] = useState([]);
  const [debts, setDebts] = useState([]);
  const [stats, setStats] = useState({});
  const [isListening, setIsListening] = useState(false);
  const [voiceText, setVoiceText] = useState('');
  const [parsedVoice, setParsedVoice] = useState(null);
  const [isVoiceConfirmOpen, setIsVoiceConfirmOpen] = useState(false);
  const [newDebtor, setNewDebtor] = useState({ name: '', phone: '' });
  const [newDebt, setNewDebt] = useState({
    debtor_name: '',
    amount: '',
    reason: '',
    debt_type: 'عليه'
  });
  const [recognition, setRecognition] = useState(null);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [chartType, setChartType] = useState('pie');
  const [selectedPeriod, setSelectedPeriod] = useState('all');
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  // PWA Installation detection
  useEffect(() => {
    const checkInstalled = () => {
      setIsInstalled(window.matchMedia('(display-mode: standalone)').matches || 
                     window.navigator.standalone === true);
    };
    
    checkInstalled();
    window.addEventListener('appinstalled', checkInstalled);
    
    return () => window.removeEventListener('appinstalled', checkInstalled);
  }, []);

  // Service Worker registration
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then(registration => {
          console.log('✅ Service Worker registered:', registration);
          
          // Listen for install prompt
          navigator.serviceWorker.addEventListener('message', event => {
            if (event.data && event.data.type === 'INSTALL_PROMPT_AVAILABLE') {
              setInstallPrompt(event);
            }
          });
        })
        .catch(error => {
          console.log('❌ Service Worker registration failed:', error);
        });
    }

    // PWA install prompt
    const handleInstallPrompt = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    
    // Online/Offline status
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Enhanced speech recognition with Yemeni patterns
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'ar-YE'; // Yemeni Arabic
      
      rec.onstart = () => {
        setIsListening(true);
        setVoiceText('🎤 يا حيدي... أنا أستمع...');
        playBeepSound('start');
      };
      
      rec.onresult = async (event) => {
        const transcript = event.results[0][0].transcript;
        setVoiceText(transcript);
        
        try {
          const parsed = parseYemeniVoice(transcript);
          setParsedVoice(parsed);
          setIsVoiceConfirmOpen(true);
          playBeepSound('success');
        } catch (error) {
          console.error('Error parsing voice:', error);
          playBeepSound('error');
        }
      };
      
      rec.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
        setVoiceText('');
        playBeepSound('error');
      };
      
      rec.onend = () => {
        setIsListening(false);
      };
      
      setRecognition(rec);
    }
  }, []);

  // Enhanced Yemeni voice parsing
  const parseYemeniVoice = (text) => {
    console.log('🎤 Parsing Yemeni voice:', text);
    
    for (const { pattern, type } of YEMENI_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        const [, name, amount, reason] = match;
        return {
          debtor_name: name,
          amount: parseFloat(amount),
          reason: reason,
          debt_type: type
        };
      }
    }
    
    // Fallback to basic parsing
    const words = text.split(' ');
    let debtor_name = 'غير محدد';
    let amount = 0;
    let reason = 'غير محدد';
    let debt_type = 'عليه';
    
    // Extract amount
    const amountMatch = text.match(/(\d+)/);
    if (amountMatch) amount = parseFloat(amountMatch[1]);
    
    // Determine debt type
    if (text.includes('له') || text.includes('لـ') || text.includes('اعتمد')) {
      debt_type = 'له';
    }
    
    // Extract name and reason
    const nameWords = words.filter(word => 
      word.match(/^[ء-ي]+$/) && 
      !['سجل', 'على', 'له', 'لـ', 'دين', 'اعتمد'].includes(word)
    );
    
    if (nameWords.length > 0) debtor_name = nameWords[0];
    if (nameWords.length > 1) reason = nameWords.slice(1).join(' ');
    
    return { debtor_name, amount, reason, debt_type };
  };

  // Enhanced sound effects
  const playBeepSound = (type = 'default') => {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    let frequency, duration, volume;
    
    switch (type) {
      case 'start':
        frequency = 1000;
        duration = 0.2;
        volume = 0.3;
        break;
      case 'success':
        frequency = 800;
        duration = 0.5;
        volume = 0.4;
        // Play a success chord
        setTimeout(() => playBeepSound('success_chord'), 100);
        break;
      case 'success_chord':
        frequency = 1200;
        duration = 0.3;
        volume = 0.3;
        break;
      case 'error':
        frequency = 400;
        duration = 0.8;
        volume = 0.5;
        break;
      default:
        frequency = 800;
        duration = 0.3;
        volume = 0.3;
    }
    
    oscillator.frequency.value = frequency;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(volume, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + duration);
  };

  // Load data with offline support
  useEffect(() => {
    loadDebtors();
    loadDebts();
    loadStats();
  }, []);

  const loadDebtors = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/debtors`);
      if (response.ok) {
        const data = await response.json();
        setDebtors(data);
      }
    } catch (error) {
      console.error('Error loading debtors:', error);
      // Try loading from cache if offline
      if (isOffline) {
        // Implementation for offline cache loading
      }
    }
  };

  const loadDebts = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/debts`);
      if (response.ok) {
        const data = await response.json();
        setDebts(data);
      }
    } catch (error) {
      console.error('Error loading debts:', error);
    }
  };

  const loadStats = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/stats`);
      if (response.ok) {
        const data = await response.json();
        setStats(data);
      }
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const startListening = () => {
    if (recognition) {
      navigator.vibrate && navigator.vibrate([100, 50, 100]);
      recognition.start();
    }
  };

  const stopListening = () => {
    if (recognition) {
      recognition.stop();
    }
  };

  const confirmVoiceDebt = async () => {
    if (!parsedVoice) return;
    
    try {
      const response = await fetch(`${API_BASE}/api/debts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          debtor_name: parsedVoice.debtor_name,
          amount: parsedVoice.amount,
          reason: parsedVoice.reason,
          debt_type: parsedVoice.debt_type
        })
      });
      
      if (response.ok) {
        setIsVoiceConfirmOpen(false);
        setParsedVoice(null);
        setVoiceText('');
        loadDebtors();
        loadDebts();
        loadStats();
        
        playBeepSound('success');
        navigator.vibrate && navigator.vibrate([200, 100, 200]);
        
        // Show success notification
        if (notifications && 'Notification' in window) {
          new Notification('تم تسجيل الدين! 🔥', {
            body: `${parsedVoice.debtor_name}: ${parsedVoice.amount} ريال`,
            icon: '/icon-192.png'
          });
        }
      }
    } catch (error) {
      console.error('Error creating debt:', error);
      playBeepSound('error');
    }
  };

  const addDebtor = async () => {
    if (!newDebtor.name) return;
    
    try {
      const response = await fetch(`${API_BASE}/api/debtors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newDebtor)
      });
      
      if (response.ok) {
        setNewDebtor({ name: '', phone: '' });
        loadDebtors();
        playBeepSound('success');
      }
    } catch (error) {
      console.error('Error creating debtor:', error);
      playBeepSound('error');
    }
  };

  const addDebt = async () => {
    if (!newDebt.debtor_name || !newDebt.amount) return;
    
    try {
      const response = await fetch(`${API_BASE}/api/debts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newDebt,
          amount: parseFloat(newDebt.amount)
        })
      });
      
      if (response.ok) {
        setNewDebt({ debtor_name: '', amount: '', reason: '', debt_type: 'عليه' });
        loadDebtors();
        loadDebts();
        loadStats();
        playBeepSound('success');
      }
    } catch (error) {
      console.error('Error creating debt:', error);
      playBeepSound('error');
    }
  };

  const updateDebtStatus = async (debtId, status) => {
    try {
      const response = await fetch(`${API_BASE}/api/debts/${debtId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      
      if (response.ok) {
        loadDebtors();
        loadDebts();
        loadStats();
        playBeepSound('success');
      }
    } catch (error) {
      console.error('Error updating debt status:', error);
      playBeepSound('error');
    }
  };

  // PWA Install handler
  const handleInstallClick = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      
      if (outcome === 'accepted') {
        setInstallPrompt(null);
        playBeepSound('success');
      }
    }
  };

  // Request notification permission
  const requestNotificationPermission = async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      setNotifications(permission === 'granted');
    }
  };

  // Generate PDF report
  const generatePDFReport = () => {
    const printWindow = window.open('', '_blank');
    const reportHTML = `
      <!DOCTYPE html>
      <html dir="rtl">
        <head>
          <meta charset="UTF-8">
          <title>تقرير الديون - قاهر الديون</title>
          <style>
            body { font-family: 'Tajawal', Arial, sans-serif; direction: rtl; }
            .header { text-align: center; color: #dc2626; margin-bottom: 30px; }
            .stats { display: flex; justify-content: space-around; margin: 20px 0; }
            .debt-item { border: 1px solid #ddd; margin: 10px 0; padding: 10px; }
            .footer { text-align: center; margin-top: 30px; color: #666; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>⚔️ تقرير الديون - قاهر الديون</h1>
            <p>تطوير: أسامة المعاين و سليمان الكامل</p>
          </div>
          <div class="stats">
            <div>المدينون: ${stats.total_debtors || 0}</div>
            <div>لهم علينا: ${stats.total_له || 0} ريال</div>
            <div>لنا عليهم: ${stats.total_عليه || 0} ريال</div>
          </div>
          <div class="debts">
            ${debts.map(debt => `
              <div class="debt-item">
                <strong>${debt.debtor_name}</strong> - ${debt.amount} ريال
                <br>السبب: ${debt.reason} | النوع: ${debt.debt_type} | الحالة: ${debt.status}
              </div>
            `).join('')}
          </div>
          <div class="footer">
            <p>تم إنشاء التقرير في: ${new Date().toLocaleDateString('ar-SA')}</p>
            <p>قاهر الديون - تطبيق لا ينسى الدين، ولا يغفر للمماطلين 🔥</p>
          </div>
        </body>
      </html>
    `;
    
    printWindow.document.write(reportHTML);
    printWindow.document.close();
    printWindow.print();
  };

  // Share functionality
  const shareReport = async () => {
    const shareData = {
      title: 'تقرير الديون - قاهر الديون',
      text: `إجمالي الديون: ${stats.total_debtors || 0} مدين\nلهم علينا: ${stats.total_له || 0} ريال\nلنا عليهم: ${stats.total_عليه || 0} ريال`,
      url: window.location.href
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        playBeepSound('success');
      } catch (error) {
        console.log('Error sharing:', error);
      }
    } else {
      // Fallback: copy to clipboard
      navigator.clipboard.writeText(shareData.text);
      playBeepSound('success');
    }
  };

  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-jihad-dark' : 'bg-gray-50'} text-white font-tajawal transition-all duration-500`} dir="rtl">
      {/* Offline indicator */}
      {isOffline && (
        <div className="bg-yellow-600 text-black p-2 text-center">
          <Zap className="inline h-4 w-4 ml-1" />
          وضع عدم الاتصال - البيانات محفوظة محلياً
        </div>
      )}

      {/* Enhanced Header */}
      <header className="bg-black/50 backdrop-blur-md border-b border-red-900/30 sticky top-0 z-50">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Sword className="h-8 w-8 text-red-500 animate-pulse" />
              <div>
                <h1 className="text-2xl font-bold text-red-400 text-glow">قاهر الديون</h1>
                <p className="text-sm text-gray-400">جهاد المحاسبة الملحمي</p>
              </div>
              {isInstalled && <Crown className="h-6 w-6 text-yellow-400" />}
            </div>
            
            {/* Enhanced Voice Button */}
            <div className="flex items-center gap-4">
              <Button
                onClick={isListening ? stopListening : startListening}
                className={`relative h-14 w-14 rounded-full transition-all duration-300 ${
                  isListening 
                    ? 'bg-red-600 hover:bg-red-700 animate-pulse scale-110' 
                    : 'bg-red-800 hover:bg-red-700 hover:scale-105'
                } border-2 border-red-400 shadow-lg shadow-red-900/50`}
              >
                {isListening ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
                {isListening && (
                  <>
                    <div className="absolute inset-0 rounded-full border-2 border-red-400 animate-ping"></div>
                    <div className="absolute inset-0 rounded-full border-2 border-red-300 animate-ping animation-delay-300"></div>
                  </>
                )}
              </Button>
              
              {/* Install PWA Button */}
              {!isInstalled && installPrompt && (
                <Button
                  onClick={handleInstallClick}
                  className="bg-green-700 hover:bg-green-600 text-white px-4 py-2 rounded-lg"
                >
                  <Download className="h-4 w-4 ml-1" />
                  تثبيت التطبيق
                </Button>
              )}
              
              {voiceText && (
                <div className="voice-bubble bg-black/70 px-4 py-2 rounded-lg border border-red-900/50 max-w-xs">
                  <p className="text-sm">{voiceText}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Voice Confirmation Dialog */}
      <Dialog open={isVoiceConfirmOpen} onOpenChange={setIsVoiceConfirmOpen}>
        <DialogContent className="bg-black border-red-900 text-white">
          <DialogHeader>
            <DialogTitle className="text-xl text-red-400 flex items-center gap-2">
              <Sparkles className="h-5 w-5" />
              تأكيد تسجيل الدين الصوتي 🎤
            </DialogTitle>
          </DialogHeader>
          {parsedVoice && (
            <div className="space-y-4">
              <div className="bg-red-950/30 p-4 rounded-lg border border-red-800">
                <p className="text-lg mb-2 text-center">✨ تم تحليل الصوت بذكاء ملحمي:</p>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-300">المدين:</span>
                    <span className="font-bold text-red-300">{parsedVoice.debtor_name}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-300">المبلغ:</span>
                    <span className="font-bold text-green-300">{parsedVoice.amount} ريال</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-300">السبب:</span>
                    <span className="font-bold text-yellow-300">{parsedVoice.reason}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-300">النوع:</span>
                    <Badge variant={parsedVoice.debt_type === 'له' ? 'secondary' : 'destructive'}>
                      {parsedVoice.debt_type}
                    </Badge>
                  </div>
                </div>
              </div>
              <div className="flex gap-3 justify-center">
                <Button 
                  onClick={() => setIsVoiceConfirmOpen(false)}
                  variant="outline"
                  className="border-gray-600 hover:bg-gray-800"
                >
                  <XCircle className="h-4 w-4 ml-1" />
                  إلغاء
                </Button>
                <Button 
                  onClick={confirmVoiceDebt}
                  className="bg-red-600 hover:bg-red-700 glow-red"
                >
                  <CheckCircle className="h-4 w-4 ml-1" />
                  ⚔️ سجّل الآن
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-8">
        {/* Enhanced Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className="bg-black/40 border-red-900/50 card-hover">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg text-red-400 flex items-center gap-2">
                <Users className="h-5 w-5" />
                المدينون الجهاديون
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold animate-pulse">{stats.total_debtors || 0}</p>
              <Progress value={(stats.total_debtors || 0) * 10} className="mt-2" />
            </CardContent>
          </Card>
          
          <Card className="bg-black/40 border-green-900/50 card-hover">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg text-green-400">لهم علينا 💸</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-green-400">{stats.total_له || 0} ريال</p>
              <p className="text-xs text-green-300 mt-1">نحن مدينون</p>
            </CardContent>
          </Card>
          
          <Card className="bg-black/40 border-yellow-900/50 card-hover">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg text-yellow-400">لنا عليهم 💰</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-yellow-400">{stats.total_عليه || 0} ريال</p>
              <p className="text-xs text-yellow-300 mt-1">يدينون لنا</p>
            </CardContent>
          </Card>
          
          <Card className="bg-black/40 border-red-900/50 card-hover">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg text-red-400 flex items-center gap-1">
                <Bell className="h-4 w-4 animate-bounce" />
                متأخرة
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-red-400 animate-pulse">{stats.overdue_count || 0}</p>
              <p className="text-xs text-red-300 mt-1">تحتاج متابعة</p>
            </CardContent>
          </Card>
        </div>

        {/* Enhanced Tabs */}
        <Tabs defaultValue="debts" className="space-y-6">
          <TabsList className="bg-black/50 border border-red-900/50 grid grid-cols-5 w-full">
            <TabsTrigger value="debts" className="data-[state=active]:bg-red-600">الديون</TabsTrigger>
            <TabsTrigger value="debtors" className="data-[state=active]:bg-red-600">المدينون</TabsTrigger>
            <TabsTrigger value="add" className="data-[state=active]:bg-red-600">إضافة</TabsTrigger>
            <TabsTrigger value="charts" className="data-[state=active]:bg-red-600">المخططات</TabsTrigger>
            <TabsTrigger value="settings" className="data-[state=active]:bg-red-600">الإعدادات</TabsTrigger>
          </TabsList>

          {/* Debts Tab */}
          <TabsContent value="debts" className="space-y-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-red-400">📜 سجل الديون الملحمي</h2>
              <div className="flex gap-2">
                <Button
                  onClick={generatePDFReport}
                  className="bg-blue-700 hover:bg-blue-600"
                  size="sm"
                >
                  <FileText className="h-4 w-4 ml-1" />
                  تقرير PDF
                </Button>
                <Button
                  onClick={shareReport} 
                  className="bg-green-700 hover:bg-green-600"
                  size="sm"
                >
                  <Share2 className="h-4 w-4 ml-1" />
                  مشاركة
                </Button>
              </div>
            </div>
            
            <div className="grid gap-4">
              {debts.map((debt, index) => (
                <Card key={debt.id} className="bg-black/40 border-red-900/30 hover:border-red-700/50 transition-all duration-300 card-hover" 
                      style={{ animationDelay: `${index * 0.1}s` }}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-3">
                          <h3 className="font-bold text-lg">{debt.debtor_name}</h3>
                          <Badge 
                            variant={debt.debt_type === 'له' ? 'secondary' : 'destructive'}
                            className={debt.debt_type === 'له' ? 'bg-green-900 text-green-200' : 'bg-red-900 text-red-200'}
                          >
                            {debt.debt_type}
                          </Badge>
                          <Badge 
                            variant={debt.status === 'مسددة' ? 'secondary' : 'destructive'}
                            className={debt.status === 'مسددة' ? 'bg-blue-900 text-blue-200' : 'bg-yellow-900 text-yellow-200'}
                          >
                            {debt.status}
                          </Badge>
                        </div>
                        <p className="text-2xl font-bold text-red-400 glow-red">{debt.amount} ريال</p>
                        <p className="text-gray-400">⚔️ السبب: {debt.reason}</p>
                        <p className="text-xs text-gray-500">
                          📅 {new Date(debt.created_at).toLocaleDateString('ar-SA')}
                        </p>
                      </div>
                      
                      <div className="flex gap-2">
                        {debt.status === 'متأخرة' && (
                          <Button
                            onClick={() => updateDebtStatus(debt.id, 'مسددة')}
                            size="sm"
                            className="bg-green-700 hover:bg-green-600 transition-all duration-300"
                          >
                            <CheckCircle className="h-4 w-4 ml-1" />
                            سدد
                          </Button>
                        )}
                        {debt.status === 'مسددة' && (
                          <Button
                            onClick={() => updateDebtStatus(debt.id, 'متأخرة')}
                            size="sm"
                            variant="outline"
                            className="border-gray-600 hover:bg-gray-800"
                          >
                            <XCircle className="h-4 w-4 ml-1" />
                            إلغاء
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Debtors Tab */}
          <TabsContent value="debtors" className="space-y-4">
            <h2 className="text-xl font-bold text-red-400 mb-4">👥 قائمة المدينين المستهدفين</h2>
            <div className="grid gap-4">
              {debtors.map((debtor, index) => (
                <Card key={debtor.id} className="bg-black/40 border-red-900/30 card-hover"
                      style={{ animationDelay: `${index * 0.1}s` }}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-bold text-xl flex items-center gap-2">
                          <Crown className="h-5 w-5 text-yellow-400" />
                          {debtor.name}
                        </h3>
                        {debtor.phone && <p className="text-gray-400">📱 {debtor.phone}</p>}
                      </div>
                      <div className="text-left space-y-1">
                        <p className="text-green-400 font-bold">له: {debtor.total_له} ريال</p>
                        <p className="text-yellow-400 font-bold">عليه: {debtor.total_عليه} ريال</p>
                        <Progress 
                          value={Math.max(debtor.total_له, debtor.total_عليه) / 100} 
                          className="w-24"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Add Tab */}
          <TabsContent value="add" className="space-y-6">
            {/* Add Debtor */}
            <Card className="bg-black/40 border-red-900/50">
              <CardHeader>
                <CardTitle className="text-red-400 flex items-center gap-2">
                  <Plus className="h-5 w-5" />
                  إضافة مدين جديد للقائمة الجهادية
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  placeholder="اسم المدين الجديد"
                  value={newDebtor.name}
                  onChange={(e) => setNewDebtor({...newDebtor, name: e.target.value})}
                  className="bg-black/50 border-red-900/50 focus:border-red-400"
                />
                <Input
                  placeholder="رقم الجوال (اختياري)"
                  value={newDebtor.phone}
                  onChange={(e) => setNewDebtor({...newDebtor, phone: e.target.value})}
                  className="bg-black/50 border-red-900/50 focus:border-red-400"
                />
                <Button onClick={addDebtor} className="bg-red-600 hover:bg-red-700 w-full glow-red">
                  <Plus className="h-4 w-4 ml-1" />
                  ⚔️ إضافة مدين
                </Button>
              </CardContent>
            </Card>

            {/* Add Debt */}
            <Card className="bg-black/40 border-red-900/50">
              <CardHeader>
                <CardTitle className="text-red-400 flex items-center gap-2">
                  <Sword className="h-5 w-5" />
                  تسجيل دين جديد للمحاسبة
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  placeholder="اسم المدين"
                  value={newDebt.debtor_name}
                  onChange={(e) => setNewDebt({...newDebt, debtor_name: e.target.value})}
                  className="bg-black/50 border-red-900/50 focus:border-red-400"
                />
                <Input
                  type="number"
                  placeholder="المبلغ (ريال)"
                  value={newDebt.amount}
                  onChange={(e) => setNewDebt({...newDebt, amount: e.target.value})}
                  className="bg-black/50 border-red-900/50 focus:border-red-400"
                />
                <Input
                  placeholder="السبب / البيان"
                  value={newDebt.reason}
                  onChange={(e) => setNewDebt({...newDebt, reason: e.target.value})}
                  className="bg-black/50 border-red-900/50 focus:border-red-400"
                />
                <Select 
                  value={newDebt.debt_type} 
                  onValueChange={(value) => setNewDebt({...newDebt, debt_type: value})}
                >
                  <SelectTrigger className="bg-black/50 border-red-900/50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-black border-red-900">
                    <SelectItem value="عليه">عليه (مديون لي)</SelectItem>
                    <SelectItem value="له">له (أدين له)</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={addDebt} className="bg-red-600 hover:bg-red-700 w-full glow-red">
                  <Sword className="h-4 w-4 ml-1" />
                  ⚔️ تسجيل الدين
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Charts Tab */}
          <TabsContent value="charts" className="space-y-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-red-400">📊 مخططات التحليل الملحمي</h2>
              <div className="flex gap-2">
                <Select value={chartType} onValueChange={setChartType}>
                  <SelectTrigger className="w-32 bg-black/50 border-red-900/50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-black border-red-900">
                    <SelectItem value="pie">دائري</SelectItem>
                    <SelectItem value="bar">أعمدة</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Simple Charts Placeholder */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="bg-black/40 border-red-900/50">
                <CardHeader>
                  <CardTitle className="text-red-400 flex items-center gap-2">
                    <PieChart className="h-5 w-5" />
                    توزيع الديون حسب النوع
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-center h-48 text-gray-400">
                    <div className="text-center">
                      <BarChart3 className="h-16 w-16 mx-auto mb-4 text-red-400" />
                      <p>لهم علينا: {stats.total_له || 0} ريال</p>
                      <p>لنا عليهم: {stats.total_عليه || 0} ريال</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-black/40 border-red-900/50">
                <CardHeader>
                  <CardTitle className="text-red-400 flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    إحصائيات المدينين
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {debtors.slice(0, 5).map((debtor, index) => (
                      <div key={debtor.id} className="flex justify-between items-center">
                        <span>{debtor.name}</span>
                        <div className="flex gap-2 text-sm">
                          <span className="text-green-400">{debtor.total_له}</span>
                          <span className="text-yellow-400">{debtor.total_عليه}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-6">
            <h2 className="text-xl font-bold text-red-400 mb-4">⚙️ إعدادات التطبيق الجهادي</h2>
            
            <Card className="bg-black/40 border-red-900/50">
              <CardHeader>
                <CardTitle className="text-red-400">الإعدادات العامة</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium">الوضع المظلم</h3>
                    <p className="text-sm text-gray-400">تفعيل الثيم الجهادي المظلم</p>
                  </div>
                  <Switch 
                    checked={isDarkMode} 
                    onCheckedChange={setIsDarkMode}
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium">الإشعارات</h3>
                    <p className="text-sm text-gray-400">تفعيل التذكيرات الجهادية</p>
                  </div>
                  <Switch 
                    checked={notifications} 
                    onCheckedChange={requestNotificationPermission}
                  />
                </div>
              </CardContent>
            </Card>

            {/* About Section */}
            <Card className="bg-black/40 border-red-900/50">
              <CardHeader>
                <CardTitle className="text-red-400 flex items-center gap-2">
                  <Crown className="h-5 w-5 text-yellow-400" />
                  معلومات التطبيق
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center space-y-2">
                  <h3 className="text-xl font-bold text-red-400">قاهر الديون - جهاد المحاسبة</h3>
                  <p className="text-gray-400">الإصدار 1.0.0 - PWA النسخة الملحمية</p>
                  
                  <div className="border-t border-red-900/50 pt-4 mt-4">
                    <p className="text-sm text-gray-300 mb-2">🔥 تطوير وتصميم:</p>
                    <div className="flex items-center justify-center gap-4">
                      <div className="text-center">
                        <p className="font-bold text-red-400">أسامة المعاين</p>
                        <p className="text-xs text-gray-400">مطور أول</p>
                      </div>
                      <div className="text-red-400">×</div>
                      <div className="text-center">
                        <p className="font-bold text-red-400">سليمان الكامل</p>
                        <p className="text-xs text-gray-400">مطور ثاني</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="border-t border-red-900/50 pt-4 mt-4">
                    <p className="text-xs text-gray-500 italic">
                      "تطبيق لا ينسى الدين، ولا يغفر للمماطلين" 🔥
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Enhanced Footer */}
      <footer className="bg-black/50 border-t border-red-900/30 py-8 mt-12">
        <div className="container mx-auto px-6 text-center space-y-4">
          <div className="flex items-center justify-center gap-2 text-red-400">
            <Sword className="h-5 w-5" />
            <span className="font-bold">قاهر الديون</span>
            <Sword className="h-5 w-5" />
          </div>
          <p className="text-gray-400">
            تطبيق إدارة الديون الذكي بالصوت والذكاء الاصطناعي
          </p>
          <p className="text-sm text-gray-500">
            تطوير: أسامة المعاين و سليمان الكامل | 2024
          </p>
          <p className="text-xs text-gray-600 italic">
            "تطبيق لا ينسى الدين، ولا يغفر للمماطلين" 🔥
          </p>
        </div>
      </footer>

      {/* Floating Action Button for Quick Voice */}
      <div className="floating-mic">
        <Button
          onClick={startListening}
          className="h-16 w-16 rounded-full bg-red-600 hover:bg-red-700 border-2 border-red-400 shadow-2xl"
          disabled={isListening}
        >
          <Mic className="h-8 w-8" />
        </Button>
      </div>
    </div>
  );
}

export default App;