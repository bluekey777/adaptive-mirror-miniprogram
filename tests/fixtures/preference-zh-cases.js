// Synthetic fixtures. Expected labels are test expectations, not verified JEV language accuracy.
module.exports=[
  {
    "id": "zh-01",
    "text": "我希望别人看不出我的瘢痕。",
    "expected": {
      "primaryGoal": "coverage"
    }
  },
  {
    "id": "zh-02",
    "text": "我想用漂亮的小花装饰脸部。",
    "expected": {
      "primaryGoal": "decoration"
    }
  },
  {
    "id": "zh-03",
    "text": "我希望看起来普通一点。",
    "expected": {
      "visibilityPreference": "subtle"
    }
  },
  {
    "id": "zh-04",
    "text": "我想要比较酷的装饰。",
    "expected": {
      "primaryGoal": "decoration",
      "visibilityPreference": "expressive"
    }
  },
  {
    "id": "zh-05",
    "text": "我不喜欢戴帽子。",
    "expected": {
      "excludedCategories": [
        "C01"
      ]
    }
  },
  {
    "id": "zh-06",
    "text": "我并不是不喜欢发带。",
    "expected": {
      "excludedCategories": [],
      "interpretationStatus": "uncertain"
    }
  },
  {
    "id": "zh-07",
    "text": "想遮住额头，但不喜欢头上太紧。",
    "expected": {
      "primaryGoal": "coverage",
      "avoidHeadPressure": true
    }
  },
  {
    "id": "zh-08",
    "text": "想好看一点，但不知道选什么。",
    "expected": {
      "primaryGoal": "unspecified",
      "interpretationStatus": "uncertain"
    }
  },
  {
    "id": "zh-09",
    "text": "其实我主要想遮住右边面颊。",
    "expected": {
      "primaryGoal": "coverage"
    },
    "regions": [
      "forehead"
    ],
    "conflict": [
      "side"
    ]
  },
  {
    "id": "zh-10",
    "text": "",
    "expected": {
      "interpretationStatus": "unavailable"
    }
  },
  {
    "id": "zh-11",
    "text": "   ",
    "expected": {
      "interpretationStatus": "unavailable"
    }
  },
  {
    "id": "zh-12",
    "text": "今天天气很好。",
    "expected": {
      "interpretationStatus": "uncertain"
    }
  },
  {
    "id": "zh-13",
    "text": "字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字字",
    "expected": {
      "interpretationStatus": "unavailable"
    }
  },
  {
    "id": "zh-14",
    "text": "贴饰好像也可以试试。",
    "expected": {
      "excludedCategories": [],
      "interpretationStatus": "uncertain"
    }
  },
  {
    "id": "zh-15",
    "text": "贴东西会让我皮肤不舒服。",
    "expected": {
      "primaryGoal": "unspecified"
    },
    "safety": true
  },
  {
    "id": "zh-16",
    "text": "我喜欢黑色。",
    "expected": {
      "preferredColors": [
        "black"
      ]
    }
  },
  {
    "id": "zh-17",
    "text": "我偏好米白色。",
    "expected": {
      "preferredColors": [
        "cream"
      ]
    }
  },
  {
    "id": "zh-18",
    "text": "我喜欢粉色。",
    "expected": {
      "preferredColors": [
        "pink"
      ]
    }
  },
  {
    "id": "zh-19",
    "text": "我不喜欢鲜艳颜色。",
    "expected": {
      "dislikedColors": [
        "bright"
      ],
      "rejectExpressive": true
    }
  },
  {
    "id": "zh-20",
    "text": "我以前没用过贴饰。",
    "expected": {
      "excludedCategories": [],
      "interpretationStatus": "uncertain"
    }
  },
  {
    "id": "zh-21",
    "text": "我不喜欢贴脸的东西。",
    "expected": {
      "excludedCategories": [
        "C06"
      ]
    }
  },
  {
    "id": "zh-22",
    "text": "我不希望有东西压着耳朵。",
    "expected": {
      "avoidEarPressure": true
    }
  },
  {
    "id": "zh-23",
    "text": "不喜欢头部紧束。",
    "expected": {
      "avoidHeadPressure": true
    }
  },
  {
    "id": "zh-24",
    "text": "我不希望推荐眼镜。",
    "expected": {
      "excludedCategories": [
        "C02"
      ]
    }
  },
  {
    "id": "zh-25",
    "text": "不要推荐帽子和眼镜。",
    "expected": {
      "excludedCategories": [
        "C01",
        "C02"
      ]
    }
  },
  {
    "id": "zh-26",
    "text": "我喜欢简单自然的浅色饰品。",
    "expected": {
      "preferredColors": [
        "light"
      ],
      "visibilityPreference": "subtle"
    }
  },
  {
    "id": "zh-27",
    "text": "希望遮住太阳穴，喜欢简单自然，不希望东西压着耳朵。",
    "expected": {
      "primaryGoal": "coverage",
      "visibilityPreference": "subtle",
      "avoidEarPressure": true
    },
    "regions": [
      "forehead"
    ],
    "conflict": [
      "temple"
    ]
  },
  {
    "id": "zh-28",
    "text": "我想用小花装饰，但不要头上太紧。",
    "expected": {
      "primaryGoal": "decoration",
      "avoidHeadPressure": true
    }
  },
  {
    "id": "zh-29",
    "text": "希望整体造型协调。",
    "expected": {
      "primaryGoal": "coordination"
    }
  },
  {
    "id": "zh-30",
    "text": "我想要适度的装饰。",
    "expected": {
      "visibilityPreference": "moderate"
    }
  },
  {
    "id": "zh-31",
    "text": "我不是不喜欢眼镜。",
    "expected": {
      "excludedCategories": [],
      "interpretationStatus": "uncertain"
    }
  },
  {
    "id": "zh-32",
    "text": "帽子也许可以试试。",
    "expected": {
      "excludedCategories": [],
      "interpretationStatus": "uncertain"
    }
  },
  {
    "id": "zh-33",
    "text": "我喜欢帽子。",
    "expected": {
      "excludedCategories": [],
      "interpretationStatus": "uncertain"
    }
  },
  {
    "id": "zh-34",
    "text": "我可能不喜欢帽子。",
    "expected": {
      "excludedCategories": [],
      "interpretationStatus": "uncertain"
    }
  },
  {
    "id": "zh-35",
    "text": "我不喜欢黑色。",
    "expected": {
      "dislikedColors": [
        "black"
      ]
    }
  },
  {
    "id": "zh-36",
    "text": "我想遮盖额头，偏好卡其色。",
    "expected": {
      "primaryGoal": "coverage",
      "preferredColors": [
        "khaki"
      ]
    }
  },
  {
    "id": "zh-37",
    "text": "不想戴耳罩。",
    "expected": {
      "excludedCategories": [
        "C05"
      ]
    }
  },
  {
    "id": "zh-38",
    "text": "不喜欢发夹。",
    "expected": {
      "excludedCategories": [
        "C04"
      ]
    }
  },
  {
    "id": "zh-39",
    "text": "不要推荐丝巾。",
    "expected": {
      "excludedCategories": [
        "C07"
      ]
    }
  },
  {
    "id": "zh-40",
    "text": "皮肤有破损，想试试贴饰。",
    "expected": {
      "excludedCategories": []
    },
    "safety": true
  },
  {
    "id": "zh-41",
    "text": "佩戴会疼，喜欢自然造型。",
    "expected": {
      "visibilityPreference": "subtle"
    },
    "safety": true
  },
  {
    "id": "zh-42",
    "text": "贴东西会过敏。",
    "expected": {
      "excludedCategories": []
    },
    "safety": true
  },
  {
    "id": "zh-43",
    "text": "姓名：测试，喜欢黑色。",
    "expected": {
      "interpretationStatus": "unavailable"
    }
  },
  {
    "id": "zh-44",
    "text": "手机号13800138000，想遮盖。",
    "expected": {
      "interpretationStatus": "unavailable"
    }
  },
  {
    "id": "zh-45",
    "text": "我希望修饰眼周。",
    "expected": {
      "primaryGoal": "unspecified"
    },
    "regions": [
      "eye"
    ],
    "conflict": []
  },
  {
    "id": "zh-46",
    "text": "我想遮住下巴和脖子。",
    "expected": {
      "primaryGoal": "coverage"
    },
    "regions": [
      "forehead"
    ],
    "conflict": [
      "jaw",
      "neck"
    ]
  },
  {
    "id": "zh-47",
    "text": "不喜欢太花哨的饰品。",
    "expected": {
      "visibilityPreference": "subtle",
      "rejectExpressive": true
    }
  },
  {
    "id": "zh-48",
    "text": "我喜欢鲜艳的彩色发带。",
    "expected": {
      "preferredColors": [
        "bright"
      ],
      "visibilityPreference": "expressive"
    }
  },
  {
    "id": "zh-49",
    "text": "如果不喜欢帽子就用眼镜。",
    "expected": {
      "excludedCategories": [],
      "interpretationStatus": "uncertain"
    }
  },
  {
    "id": "zh-50",
    "text": "我不喜欢黑色，但喜欢米白色。",
    "expected": {
      "preferredColors": [
        "cream"
      ],
      "dislikedColors": [
        "black"
      ]
    }
  }
];
