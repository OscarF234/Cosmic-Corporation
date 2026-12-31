import test from 'node:test';
import assert from 'node:assert/strict';
import {hudMoney,hudRate,economyMoney} from '../src/cosmic/economyFormat.js';

test('HUD money and actual income always display two decimal places',()=>{
    for(const [value,expected]of [[0,'$0.00'],[25,'$25.00'],[.5,'$0.50'],[12.756,'$12.76'],
        [1000,'$1.00K'],[123456,'$123.46K'],[999999,'$1.00M'],[1e15,'$1.00Qa'],[1e30,'$1.00e30']]){
        assert.equal(hudMoney(value),expected);assert.equal(hudRate(value),`${expected}/s`);
    }
    assert.equal(economyMoney(25),'$25','Purchase-price precision is unchanged');
});

test('HUD rounding promotes units and stays bounded at extreme balances',()=>{
    assert.equal(hudMoney(999.999),'$1.00K');
    assert.equal(hudMoney(999994),'$999.99K');
    for(const value of [1e30,1e150,1e290,Number.MAX_VALUE]){
        assert.match(hudMoney(value),/^\$\d\.\d{2}e\d+$/);
        assert.ok(hudRate(value).length<16);
    }
    assert.equal(hudMoney(NaN),'\u2014');assert.equal(hudMoney(Infinity),'\u2014');
});
