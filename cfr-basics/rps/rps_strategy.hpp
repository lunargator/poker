#pragma once

#include "../../include.hpp"

class RockPaperScissorsStrategy { 
    public:
    static constexpr int N = 3;

    private: 
    bool learn; 
    array<int, N> actionUtility{}, regret{}; 
    array<double, N> strategy, totalStrategy{}; 

    mt19937 rng;
    uniform_real_distribution<double> real_dist{0.0, 1.0};
    
    public: 
    const array<int, N>& GetRegret() const { return regret; }
    const array<double, N>& GetStrategy() const { return strategy; }
    array<double, N> GetAvgStrategy() const { return Normalize(totalStrategy); } 

    RockPaperScissorsStrategy(array<double, N> strategy, bool learn, mt19937::result_type seed) 
        : learn(learn), strategy(Normalize(strategy)), rng(seed) { } 
    
    int GetAction() { 
        if(learn) { 
            transform(regret.begin(), regret.end(), strategy.begin(),[](int x) { return static_cast<double>(x); }); 
            strategy = Normalize(strategy), AddStrategy(); 
        } 
        double num = real_dist(rng); 
        int cur = 0; 
        while((num -= strategy[cur]) >= 0 && cur + 1 < N) cur++; 
        return cur; 
    }
    void Update(int action, int otherAction) { 
        if(!learn) return; 
        for(int i = 0; i < N; i++) actionUtility[i] = (GetUtility(i, otherAction)); 
        for(int i = 0; i < N; i++) regret[i] += actionUtility[i] - actionUtility[action]; 
    }
    static array<double, N> Normalize(array<double, N> a) { 
        double sum = accumulate(a.begin(), a.end(), double{0}, [](double cur, double x) { return cur + max(double{0}, x); } ); 
        if(sum > 0) for_each(a.begin(), a.end(), [sum](double &x) { x = max(double{0}, x) / sum; }); 
        else for_each(a.begin(), a.end(), [](double &x) { x = double{1} / N; }); 
        return a; 
    }
   
    private: 
    void AddStrategy() { transform(totalStrategy.begin(), totalStrategy.end(), strategy.begin(), totalStrategy.begin(), plus<>()); } 
    int GetUtility(int action, int otherAction) { 
        if(action == (otherAction + 1) % N) return 1; 
        else if(otherAction == (action + 1) % N) return -1; 
        return 0; 
    } 
}; 