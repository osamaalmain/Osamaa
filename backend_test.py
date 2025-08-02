#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import requests
import sys
import json
from datetime import datetime
import uuid

class DebtCrusherAPITester:
    def __init__(self, base_url="https://1b37532f-126e-4082-9c3e-916498e8b489.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.created_debtor_id = None
        self.created_debt_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        if headers is None:
            headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, ensure_ascii=False, indent=2)}")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {json.dumps(error_data, ensure_ascii=False, indent=2)}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test health endpoint"""
        return self.run_test(
            "Health Check",
            "GET",
            "api/health",
            200
        )

    def test_get_initial_stats(self):
        """Test getting initial statistics"""
        return self.run_test(
            "Get Initial Statistics",
            "GET",
            "api/stats",
            200
        )

    def test_get_empty_debtors(self):
        """Test getting debtors when empty"""
        return self.run_test(
            "Get Empty Debtors List",
            "GET",
            "api/debtors",
            200
        )

    def test_get_empty_debts(self):
        """Test getting debts when empty"""
        return self.run_test(
            "Get Empty Debts List",
            "GET",
            "api/debts",
            200
        )

    def test_create_debtor(self):
        """Test creating a new debtor"""
        # Use a unique name with timestamp to avoid conflicts
        import time
        timestamp = str(int(time.time()))
        test_debtor = {
            "name": f"محمد علي {timestamp}",
            "phone": "0501234567"
        }
        
        success, response = self.run_test(
            "Create New Debtor",
            "POST",
            "api/debtors",
            200,
            data=test_debtor
        )
        
        if success and 'debtor' in response:
            self.created_debtor_id = response['debtor']['id']
            print(f"   Created debtor ID: {self.created_debtor_id}")
        
        return success

    def test_create_debt_عليه(self):
        """Test creating a debt where debtor owes money (عليه)"""
        test_debt = {
            "debtor_name": "أحمد محمد",
            "amount": 500.0,
            "reason": "قات",
            "debt_type": "عليه"
        }
        
        success, response = self.run_test(
            "Create Debt (عليه - debtor owes)",
            "POST",
            "api/debts",
            200,
            data=test_debt
        )
        
        if success and 'debt' in response:
            self.created_debt_id = response['debt']['id']
            print(f"   Created debt ID: {self.created_debt_id}")
        
        return success

    def test_create_debt_له(self):
        """Test creating a debt where we owe money (له)"""
        test_debt = {
            "debtor_name": "زيد علي",
            "amount": 100.0,
            "reason": "لبن",
            "debt_type": "له"
        }
        
        return self.run_test(
            "Create Debt (له - we owe)",
            "POST",
            "api/debts",
            200,
            data=test_debt
        )[0]

    def test_voice_parsing_عليه(self):
        """Test Arabic voice parsing for عليه debt"""
        test_voice = {
            "voice_text": "سجّل على أحمد 500 قات"
        }
        
        success, response = self.run_test(
            "Parse Arabic Voice (عليه)",
            "POST",
            "api/debts/voice/parse",
            200,
            data=test_voice
        )
        
        if success and 'parsed' in response:
            parsed = response['parsed']
            print(f"   Parsed debtor: {parsed.get('debtor_name')}")
            print(f"   Parsed amount: {parsed.get('amount')}")
            print(f"   Parsed reason: {parsed.get('reason')}")
            print(f"   Parsed type: {parsed.get('debt_type')}")
            
            # Validate parsing results
            if (parsed.get('debtor_name') == 'أحمد' and 
                parsed.get('amount') == 500.0 and
                parsed.get('reason') == 'قات' and
                parsed.get('debt_type') == 'عليه'):
                print("   ✅ Voice parsing results are correct!")
            else:
                print("   ⚠️ Voice parsing results may need adjustment")
        
        return success

    def test_voice_parsing_له(self):
        """Test Arabic voice parsing for له debt"""
        test_voice = {
            "voice_text": "دين لزيد 100 لبن"
        }
        
        success, response = self.run_test(
            "Parse Arabic Voice (له)",
            "POST",
            "api/debts/voice/parse",
            200,
            data=test_voice
        )
        
        if success and 'parsed' in response:
            parsed = response['parsed']
            print(f"   Parsed debtor: {parsed.get('debtor_name')}")
            print(f"   Parsed amount: {parsed.get('amount')}")
            print(f"   Parsed reason: {parsed.get('reason')}")
            print(f"   Parsed type: {parsed.get('debt_type')}")
        
        return success

    def test_get_updated_stats(self):
        """Test getting updated statistics after adding debts"""
        success, response = self.run_test(
            "Get Updated Statistics",
            "GET",
            "api/stats",
            200
        )
        
        if success:
            stats = response
            print(f"   Total debtors: {stats.get('total_debtors', 0)}")
            print(f"   Total debts: {stats.get('total_debts', 0)}")
            print(f"   Total له (we owe): {stats.get('total_له', 0)} ريال")
            print(f"   Total عليه (they owe): {stats.get('total_عليه', 0)} ريال")
            print(f"   Overdue count: {stats.get('overdue_count', 0)}")
            print(f"   Net balance: {stats.get('net_balance', 0)} ريال")
        
        return success

    def test_get_populated_debtors(self):
        """Test getting debtors after adding some"""
        return self.run_test(
            "Get Populated Debtors List",
            "GET",
            "api/debtors",
            200
        )[0]

    def test_get_populated_debts(self):
        """Test getting debts after adding some"""
        return self.run_test(
            "Get Populated Debts List",
            "GET",
            "api/debts",
            200
        )[0]

    def test_update_debt_status(self):
        """Test updating debt status"""
        if not self.created_debt_id:
            print("⚠️ Skipping debt status update - no debt ID available")
            return True
        
        return self.run_test(
            "Update Debt Status to Paid",
            "PUT",
            f"api/debts/{self.created_debt_id}/status",
            200,
            data={"status": "مسددة"}
        )[0]

    def test_get_specific_debtor(self):
        """Test getting a specific debtor with their debts"""
        if not self.created_debtor_id:
            print("⚠️ Skipping specific debtor test - no debtor ID available")
            return True
        
        return self.run_test(
            "Get Specific Debtor",
            "GET",
            f"api/debtors/{self.created_debtor_id}",
            200
        )[0]

def main():
    print("🔥 قاهر الديون - Backend API Testing 🔥")
    print("=" * 50)
    
    # Initialize tester
    tester = DebtCrusherAPITester()
    
    # Run all tests in sequence
    test_methods = [
        tester.test_health_check,
        tester.test_get_initial_stats,
        tester.test_get_empty_debtors,
        tester.test_get_empty_debts,
        tester.test_create_debtor,
        tester.test_create_debt_عليه,
        tester.test_create_debt_له,
        tester.test_voice_parsing_عليه,
        tester.test_voice_parsing_له,
        tester.test_get_updated_stats,
        tester.test_get_populated_debtors,
        tester.test_get_populated_debts,
        tester.test_update_debt_status,
        tester.test_get_specific_debtor,
    ]
    
    print(f"\n🚀 Running {len(test_methods)} API tests...\n")
    
    for test_method in test_methods:
        try:
            test_method()
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
    
    # Print final results
    print("\n" + "=" * 50)
    print(f"📊 Test Results:")
    print(f"   Tests run: {tester.tests_run}")
    print(f"   Tests passed: {tester.tests_passed}")
    print(f"   Tests failed: {tester.tests_run - tester.tests_passed}")
    print(f"   Success rate: {(tester.tests_passed/tester.tests_run*100):.1f}%")
    
    if tester.tests_passed == tester.tests_run:
        print("\n🎉 All tests passed! Backend API is working correctly! 🔥")
        return 0
    else:
        print(f"\n⚠️ {tester.tests_run - tester.tests_passed} tests failed. Check the issues above.")
        return 1

if __name__ == "__main__":
    sys.exit(main())