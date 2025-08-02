import React, { useState, useEffect } from 'react';
import { Mic, MicOff, Plus, Users, TrendingUp, Sword, Volume2, CheckCircle, XCircle } from 'lucide-react';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { Badge } from './components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import './App.css';

const API_BASE = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';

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

  // Initialize speech recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'ar-SA'; // Arabic language
      
      rec.onstart = () => {
        setIsListening(true);
        setVoiceText('جاري الاستماع...');
      };
      
      rec.onresult = async (event) => {
        const transcript = event.results[0][0].transcript;
        setVoiceText(transcript);
        
        // Parse the voice input
        try {
          const response = await fetch(`${API_BASE}/api/debts/voice/parse`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ voice_text: transcript })
          });
          
          if (response.ok) {
            const data = await response.json();
            setParsedVoice(data.parsed);
            setIsVoiceConfirmOpen(true);
          }
        } catch (error) {
          console.error('Error parsing voice:', error);
        }
      };
      
      rec.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
        setVoiceText('');
      };
      
      rec.onend = () => {
        setIsListening(false);
      };
      
      setRecognition(rec);
    }
  }, []);

  // Load data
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
        
        // Play success sound
        playSuccessSound();
      }
    } catch (error) {
      console.error('Error creating debt:', error);
    }
  };

  const playSuccessSound = () => {
    // Create a simple beep sound
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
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
      }
    } catch (error) {
      console.error('Error creating debtor:', error);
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
      }
    } catch (error) {
      console.error('Error creating debt:', error);
    }
  };

  const updateDebtStatus = async (debtId, status) => {
    try {
      const response = await fetch(`${API_BASE}/api/debts/${debtId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(status)
      });
      
      if (response.ok) {
        loadDebtors();
        loadDebts();
        loadStats();
      }
    } catch (error) {
      console.error('Error updating debt status:', error);
    }
  };

  return (
    <div className="min-h-screen bg-jihad-dark text-white font-tajawal" dir="rtl">
      {/* Header */}
      <header className="bg-black/50 backdrop-blur-md border-b border-red-900/30 sticky top-0 z-50">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Sword className="h-8 w-8 text-red-500" />
              <div>
                <h1 className="text-2xl font-bold text-red-400">قاهر الديون</h1>
                <p className="text-sm text-gray-400">جهاد المحاسبة</p>
              </div>
            </div>
            
            {/* Voice Button */}
            <div className="flex items-center gap-4">
              <Button
                onClick={isListening ? stopListening : startListening}
                className={`relative h-14 w-14 rounded-full ${
                  isListening 
                    ? 'bg-red-600 hover:bg-red-700 animate-pulse' 
                    : 'bg-red-800 hover:bg-red-700'
                } border-2 border-red-400 shadow-lg shadow-red-900/50`}
              >
                {isListening ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
                {isListening && (
                  <div className="absolute inset-0 rounded-full border-2 border-red-400 animate-ping"></div>
                )}
              </Button>
              {voiceText && (
                <div className="bg-black/70 px-4 py-2 rounded-lg border border-red-900/50">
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
            <DialogTitle className="text-xl text-red-400">تأكيد تسجيل الدين 🎤</DialogTitle>
          </DialogHeader>
          {parsedVoice && (
            <div className="space-y-4">
              <div className="bg-red-950/30 p-4 rounded-lg border border-red-800">
                <p className="text-lg mb-2">تم تحليل الصوت:</p>
                <div className="space-y-2">
                  <p><strong>المدين:</strong> {parsedVoice.debtor_name}</p>
                  <p><strong>المبلغ:</strong> {parsedVoice.amount} ريال</p>
                  <p><strong>السبب:</strong> {parsedVoice.reason}</p>
                  <p><strong>النوع:</strong> {parsedVoice.debt_type}</p>
                </div>
              </div>
              <div className="flex gap-3 justify-end">
                <Button 
                  onClick={() => setIsVoiceConfirmOpen(false)}
                  variant="outline"
                  className="border-gray-600"
                >
                  إلغاء
                </Button>
                <Button 
                  onClick={confirmVoiceDebt}
                  className="bg-red-600 hover:bg-red-700"
                >
                  ✅ سجّل الآن
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-8">
        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className="bg-black/40 border-red-900/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg text-red-400 flex items-center gap-2">
                <Users className="h-5 w-5" />
                المدينون
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{stats.total_debtors || 0}</p>
            </CardContent>
          </Card>
          
          <Card className="bg-black/40 border-green-900/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg text-green-400">لهم علينا</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-green-400">{stats.total_له || 0} ريال</p>
            </CardContent>
          </Card>
          
          <Card className="bg-black/40 border-yellow-900/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg text-yellow-400">لنا عليهم</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-yellow-400">{stats.total_عليه || 0} ريال</p>
            </CardContent>
          </Card>
          
          <Card className="bg-black/40 border-red-900/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg text-red-400">متأخرة</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-red-400">{stats.overdue_count || 0}</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="debts" className="space-y-6">
          <TabsList className="bg-black/50 border border-red-900/50">
            <TabsTrigger value="debts" className="data-[state=active]:bg-red-600">الديون</TabsTrigger>
            <TabsTrigger value="debtors" className="data-[state=active]:bg-red-600">المدينون</TabsTrigger>
            <TabsTrigger value="add" className="data-[state=active]:bg-red-600">إضافة</TabsTrigger>
          </TabsList>

          {/* Debts Tab */}
          <TabsContent value="debts" className="space-y-4">
            <div className="grid gap-4">
              {debts.map((debt) => (
                <Card key={debt.id} className="bg-black/40 border-red-900/30 hover:border-red-700/50 transition-colors">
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
                        <p className="text-2xl font-bold text-red-400">{debt.amount} ريال</p>
                        <p className="text-gray-400">السبب: {debt.reason}</p>
                        <p className="text-xs text-gray-500">
                          {new Date(debt.created_at).toLocaleDateString('ar-SA')}
                        </p>
                      </div>
                      
                      <div className="flex gap-2">
                        {debt.status === 'متأخرة' && (
                          <Button
                            onClick={() => updateDebtStatus(debt.id, 'مسددة')}
                            size="sm"
                            className="bg-green-700 hover:bg-green-600"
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
                            className="border-gray-600"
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
            <div className="grid gap-4">
              {debtors.map((debtor) => (
                <Card key={debtor.id} className="bg-black/40 border-red-900/30">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-bold text-xl">{debtor.name}</h3>
                        {debtor.phone && <p className="text-gray-400">{debtor.phone}</p>}
                      </div>
                      <div className="text-left">
                        <p className="text-green-400">له: {debtor.total_له} ريال</p>
                        <p className="text-yellow-400">عليه: {debtor.total_عليه} ريال</p>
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
                <CardTitle className="text-red-400">إضافة مدين جديد</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  placeholder="اسم المدين"
                  value={newDebtor.name}
                  onChange={(e) => setNewDebtor({...newDebtor, name: e.target.value})}
                  className="bg-black/50 border-red-900/50"
                />
                <Input
                  placeholder="رقم الجوال (اختياري)"
                  value={newDebtor.phone}
                  onChange={(e) => setNewDebtor({...newDebtor, phone: e.target.value})}
                  className="bg-black/50 border-red-900/50"
                />
                <Button onClick={addDebtor} className="bg-red-600 hover:bg-red-700">
                  <Plus className="h-4 w-4 ml-1" />
                  إضافة مدين
                </Button>
              </CardContent>
            </Card>

            {/* Add Debt */}
            <Card className="bg-black/40 border-red-900/50">
              <CardHeader>
                <CardTitle className="text-red-400">تسجيل دين جديد</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  placeholder="اسم المدين"
                  value={newDebt.debtor_name}
                  onChange={(e) => setNewDebt({...newDebt, debtor_name: e.target.value})}
                  className="bg-black/50 border-red-900/50"
                />
                <Input
                  type="number"
                  placeholder="المبلغ"
                  value={newDebt.amount}
                  onChange={(e) => setNewDebt({...newDebt, amount: e.target.value})}
                  className="bg-black/50 border-red-900/50"
                />
                <Input
                  placeholder="السبب"
                  value={newDebt.reason}
                  onChange={(e) => setNewDebt({...newDebt, reason: e.target.value})}
                  className="bg-black/50 border-red-900/50"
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
                <Button onClick={addDebt} className="bg-red-600 hover:bg-red-700">
                  <Plus className="h-4 w-4 ml-1" />
                  تسجيل الدين
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Footer */}
      <footer className="bg-black/50 border-t border-red-900/30 py-6 mt-12">
        <div className="container mx-auto px-6 text-center">
          <p className="text-gray-400">
            قاهر الديون - تطبيق لا ينسى الدين، ولا يغفر للمماطلين 🔥
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;