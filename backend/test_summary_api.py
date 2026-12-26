#!/usr/bin/env python3
"""
测试 /api/profile/summary 接口
"""

import requests
import json

# 假设服务器运行在 localhost:8000
BASE_URL = "http://localhost:8000"

def test_summary_endpoint():
    """测试 summary 端点"""
    
    # 首先需要获取一个有效的 JWT token
    # 这里假设你已经有一个有效的 token
    # 在实际测试中，你需要先调用 /api/user/login 获取 token
    
    print("测试 /api/profile/summary 接口")
    print("=" * 50)
    
    # 模拟一个有效的 token（实际测试中需要替换为真实 token）
    # 这里只是展示测试结构
    token = "your_jwt_token_here"
    
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }
    
    try:
        # 测试 GET /api/profile/summary
        response = requests.get(
            f"{BASE_URL}/api/profile/summary",
            headers=headers
        )
        
        print(f"状态码: {response.status_code}")
        print(f"响应内容: {response.text}")
        
        if response.status_code == 200:
            data = response.json()
            print(f"用户ID: {data.get('user_id')}")
            print(f"画像摘要: {data.get('profile_summary')}")
        else:
            print(f"请求失败: {response.status_code}")
            
    except requests.exceptions.ConnectionError:
        print("错误: 无法连接到服务器。请确保服务器正在运行。")
    except Exception as e:
        print(f"测试过程中发生错误: {e}")

if __name__ == "__main__":
    test_summary_endpoint()