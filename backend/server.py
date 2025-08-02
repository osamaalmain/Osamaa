from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
import os
from motor.motor_asyncio import AsyncIOMotorClient
import uuid
from enum import Enum

app = FastAPI(title="قاهر الديون API", version="1.0.0")

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB connection
MONGO_URL = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
client = AsyncIOMotorClient(MONGO_URL)
db = client.debt_crusher

class DebtType(str, Enum):
    له = "له"  # owes to debtor
    عليه = "عليه"  # debtor owes

class DebtStatus(str, Enum):
    متأخرة = "متأخرة"
    مسددة = "مسددة"

# Models
class Debtor(BaseModel):
    id: Optional[str] = None
    name: str
    phone: Optional[str] = None
    total_له: float = 0.0  # total amount owed to debtor
    total_عليه: float = 0.0  # total amount debtor owes
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class Debt(BaseModel):
    id: Optional[str] = None
    debtor_id: Optional[str] = None  # Make optional since we'll set it from debtor_name
    debtor_name: str
    amount: float
    reason: str
    debt_type: DebtType  # له أو عليه
    status: DebtStatus = DebtStatus.متأخرة
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class VoiceDebtRequest(BaseModel):
    voice_text: str

class ParsedVoiceDebt(BaseModel):
    debtor_name: str
    amount: float
    reason: str
    debt_type: DebtType

# Voice parsing function
def parse_arabic_voice(text: str) -> ParsedVoiceDebt:
    """Parse Arabic voice input to extract debt information"""
    text = text.strip()
    
    # Initialize default values
    debtor_name = ""
    amount = 0.0
    reason = ""
    debt_type = DebtType.عليه  # default: debtor owes
    
    # Check debt type patterns
    if "له" in text or "لـ" in text:
        debt_type = DebtType.له
    elif "على" in text or "عليه" in text:
        debt_type = DebtType.عليه
    
    # Extract amount
    import re
    amount_match = re.search(r'(\d+)', text)
    if amount_match:
        amount = float(amount_match.group(1))
    
    # Extract name (usually after "على" or before amount)
    words = text.split()
    for i, word in enumerate(words):
        if word in ['على', 'له', 'لـ'] and i + 1 < len(words):
            debtor_name = words[i + 1]
            break
        elif word.isalpha() and not word in ['سجل', 'على', 'له', 'لـ', 'ريال', 'قات', 'لبن', 'تمر']:
            debtor_name = word
            break
    
    # Extract reason (look for common items)
    common_items = ['قات', 'لبن', 'تمر', 'خبز', 'رز', 'سكر', 'شاي']
    for item in common_items:
        if item in text:
            reason = item
            break
    
    if not reason:
        # Try to find the last word as reason
        words = [w for w in words if w.isalpha() and w not in ['سجل', 'على', 'له', 'لـ', 'ريال']]
        if words and words[-1] != debtor_name:
            reason = words[-1]
    
    return ParsedVoiceDebt(
        debtor_name=debtor_name or "غير محدد",
        amount=amount,
        reason=reason or "غير محدد",
        debt_type=debt_type
    )

# Helper functions
async def get_or_create_debtor(name: str, phone: Optional[str] = None) -> dict:
    """Get existing debtor or create new one"""
    debtor = await db.debtors.find_one({"name": name})
    if not debtor:
        debtor_data = {
            "id": str(uuid.uuid4()),
            "name": name,
            "phone": phone,
            "total_له": 0.0,
            "total_عليه": 0.0,
            "created_at": datetime.now(),
            "updated_at": datetime.now()
        }
        await db.debtors.insert_one(debtor_data)
        return debtor_data
    return debtor

async def update_debtor_totals(debtor_id: str):
    """Update debtor's total amounts"""
    له_total = 0.0
    عليه_total = 0.0
    
    async for debt in db.debts.find({"debtor_id": debtor_id}):
        if debt["status"] == "متأخرة":
            if debt["debt_type"] == "له":
                له_total += debt["amount"]
            else:
                عليه_total += debt["amount"]
    
    await db.debtors.update_one(
        {"id": debtor_id},
        {
            "$set": {
                "total_له": له_total,
                "total_عليه": عليه_total,
                "updated_at": datetime.now()
            }
        }
    )

# API Routes

@app.get("/api/health")
async def health_check():
    return {"status": "جاهز للجهاد المحاسبي! 🔥"}

@app.get("/api/debtors")
async def get_debtors():
    """Get all debtors"""
    debtors = []
    async for debtor in db.debtors.find():
        debtor["_id"] = str(debtor["_id"])
        debtors.append(debtor)
    return debtors

@app.get("/api/debtors/{debtor_id}")
async def get_debtor(debtor_id: str):
    """Get specific debtor with their debts"""
    debtor = await db.debtors.find_one({"id": debtor_id})
    if not debtor:
        raise HTTPException(status_code=404, detail="المدين غير موجود")
    
    debts = []
    async for debt in db.debts.find({"debtor_id": debtor_id}):
        debt["_id"] = str(debt["_id"])
        debts.append(debt)
    
    debtor["_id"] = str(debtor["_id"])
    debtor["debts"] = debts
    return debtor

@app.post("/api/debtors")
async def create_debtor(debtor: Debtor):
    """Create new debtor"""
    # Check if debtor already exists
    existing = await db.debtors.find_one({"name": debtor.name})
    if existing:
        raise HTTPException(status_code=400, detail="المدين موجود بالفعل")
    
    debtor_data = debtor.dict()
    debtor_data["id"] = str(uuid.uuid4())
    debtor_data["created_at"] = datetime.now()
    debtor_data["updated_at"] = datetime.now()
    
    result = await db.debtors.insert_one(debtor_data)
    # Remove the MongoDB ObjectId from response
    debtor_data.pop("_id", None)
    return {"message": "تم إضافة المدين بنجاح", "debtor": debtor_data}

@app.get("/api/debts")
async def get_debts():
    """Get all debts"""
    debts = []
    async for debt in db.debts.find().sort("created_at", -1):
        debt["_id"] = str(debt["_id"])
        debts.append(debt)
    return debts

@app.post("/api/debts")
async def create_debt(debt: Debt):
    """Create new debt"""
    # Get or create debtor
    debtor = await get_or_create_debtor(debt.debtor_name)
    
    debt_data = debt.dict()
    debt_data["id"] = str(uuid.uuid4())
    debt_data["debtor_id"] = debtor["id"]
    debt_data["created_at"] = datetime.now()
    debt_data["updated_at"] = datetime.now()
    
    result = await db.debts.insert_one(debt_data)
    await update_debtor_totals(debtor["id"])
    
    # Remove the MongoDB ObjectId from response
    debt_data.pop("_id", None)
    return {"message": "تم تسجيل الدين بنجاح! 💀", "debt": debt_data}

@app.post("/api/debts/voice")
async def create_debt_from_voice(request: VoiceDebtRequest):
    """Parse voice input and create debt"""
    try:
        parsed = parse_arabic_voice(request.voice_text)
        
        # Get or create debtor
        debtor = await get_or_create_debtor(parsed.debtor_name)
        
        debt_data = {
            "id": str(uuid.uuid4()),
            "debtor_id": debtor["id"],
            "debtor_name": parsed.debtor_name,
            "amount": parsed.amount,
            "reason": parsed.reason,
            "debt_type": parsed.debt_type,
            "status": DebtStatus.متأخرة,
            "created_at": datetime.now(),
            "updated_at": datetime.now()
        }
        
        result = await db.debts.insert_one(debt_data)
        await update_debtor_totals(debtor["id"])
        
        # Remove the MongoDB ObjectId from response
        debt_data.pop("_id", None)
        return {
            "message": "تم تحليل الصوت وتسجيل الدين! 🎤",
            "parsed": parsed.dict(),
            "debt": debt_data
        }
    
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"خطأ في تحليل الصوت: {str(e)}")

@app.post("/api/debts/voice/parse")
async def parse_voice_only(request: VoiceDebtRequest):
    """Parse voice input without saving"""
    try:
        parsed = parse_arabic_voice(request.voice_text)
        return {
            "message": "تم تحليل الصوت بنجاح",
            "parsed": parsed.dict(),
            "original_text": request.voice_text
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"خطأ في تحليل الصوت: {str(e)}")

class DebtStatusUpdate(BaseModel):
    status: DebtStatus

@app.put("/api/debts/{debt_id}/status")
async def update_debt_status(debt_id: str, status_update: DebtStatusUpdate):
    """Update debt status"""
    debt = await db.debts.find_one({"id": debt_id})
    if not debt:
        raise HTTPException(status_code=404, detail="الدين غير موجود")
    
    await db.debts.update_one(
        {"id": debt_id},
        {"$set": {"status": status_update.status, "updated_at": datetime.now()}}
    )
    
    await update_debtor_totals(debt["debtor_id"])
    
    return {"message": "تم تحديث حالة الدين"}

@app.delete("/api/debts/{debt_id}")
async def delete_debt(debt_id: str):
    """Delete debt"""
    debt = await db.debts.find_one({"id": debt_id})
    if not debt:
        raise HTTPException(status_code=404, detail="الدين غير موجود")
    
    await db.debts.delete_one({"id": debt_id})
    await update_debtor_totals(debt["debtor_id"])
    
    return {"message": "تم حذف الدين"}

@app.get("/api/stats")
async def get_statistics():
    """Get debt statistics"""
    total_debtors = await db.debtors.count_documents({})
    total_debts = await db.debts.count_documents({})
    
    # Calculate totals
    total_له = 0.0
    total_عليه = 0.0
    overdue_count = 0
    
    async for debt in db.debts.find({"status": "متأخرة"}):
        if debt["debt_type"] == "له":
            total_له += debt["amount"]
        else:
            total_عليه += debt["amount"]
        overdue_count += 1
    
    return {
        "total_debtors": total_debtors,
        "total_debts": total_debts,
        "total_له": total_له,
        "total_عليه": total_عليه,
        "overdue_count": overdue_count,
        "net_balance": total_له - total_عليه
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)